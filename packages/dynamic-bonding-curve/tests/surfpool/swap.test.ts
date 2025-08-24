import {
    clusterApiUrl,
    Connection,
    Keypair,
    LAMPORTS_PER_SOL,
    PublicKey,
} from '@solana/web3.js'
import { expect, test, describe, beforeEach } from 'bun:test'
import {
    DynamicBondingCurveClient,
    getCurrentPoint,
    Swap2Param,
    SwapMode,
} from '../../src'
import { BN } from 'bn.js'
import { executeTransaction, fundSol } from './common'
import { deriveDbcPoolAddress } from '../../src/helpers'
import {
    PoolConfig,
    CreateConfigAndPoolParam,
    CollectFeeMode,
    DammV2DynamicFeeMode,
    BaseFeeMode,
} from '../../src/types'
import { NATIVE_MINT } from '@solana/spl-token'

describe('Swap Tests', () => {
    let admin: Keypair
    let operator: Keypair
    let partner: Keypair
    let user: Keypair
    let poolCreator: Keypair
    let dbcClient: DynamicBondingCurveClient
    let config: Keypair
    let pool: PublicKey
    let baseMint: Keypair

    const connection = new Connection('http://127.0.0.1:8899')
    dbcClient = new DynamicBondingCurveClient(connection, 'confirmed')

    beforeEach(async () => {
        admin = Keypair.generate()
        operator = Keypair.generate()
        partner = Keypair.generate()
        user = Keypair.generate()
        poolCreator = Keypair.generate()
        baseMint = Keypair.generate()
        config = Keypair.generate()
        const receivers = [
            operator.publicKey,
            partner.publicKey,
            user.publicKey,
            poolCreator.publicKey,
        ]

        await connection.requestAirdrop(
            admin.publicKey,
            99_990 * LAMPORTS_PER_SOL
        )

        await fundSol(connection, admin, receivers)

        const param: CreateConfigAndPoolParam = {
            payer: admin.publicKey,
            config: config.publicKey,
            feeClaimer: admin.publicKey,
            leftoverReceiver: admin.publicKey,
            quoteMint: NATIVE_MINT,
            poolFees: {
                baseFee: {
                    cliffFeeNumerator: new BN('2500000'),
                    firstFactor: 0,
                    secondFactor: new BN('0'),
                    thirdFactor: new BN('0'),
                    baseFeeMode: BaseFeeMode.FeeSchedulerLinear,
                },
                dynamicFee: {
                    binStep: 1,
                    binStepU128: new BN('1844674407370955'),
                    filterPeriod: 10,
                    decayPeriod: 120,
                    reductionFactor: 1000,
                    variableFeeControl: 100000,
                    maxVolatilityAccumulator: 100000,
                },
            },
            activationType: 0,
            collectFeeMode: 0,
            migrationOption: 0,
            tokenType: 0,
            tokenDecimal: 9,
            migrationQuoteThreshold: new BN('1000000000'),
            partnerLpPercentage: 25,
            creatorLpPercentage: 25,
            partnerLockedLpPercentage: 25,
            creatorLockedLpPercentage: 25,
            sqrtStartPrice: new BN('58333726687135158'),
            lockedVesting: {
                amountPerPeriod: new BN('0'),
                cliffDurationFromMigrationTime: new BN('0'),
                frequency: new BN('0'),
                numberOfPeriod: new BN('0'),
                cliffUnlockAmount: new BN('0'),
            },
            migrationFeeOption: 0,
            tokenSupply: {
                preMigrationTokenSupply: new BN('10000000000000000000'),
                postMigrationTokenSupply: new BN('10000000000000000000'),
            },
            creatorTradingFeePercentage: 0,
            tokenUpdateAuthority: 1,
            migrationFee: {
                feePercentage: 25,
                creatorFeePercentage: 50,
            },
            migratedPoolFee: {
                collectFeeMode: CollectFeeMode.QuoteToken,
                dynamicFee: DammV2DynamicFeeMode.Disabled,
                poolFeeBps: 0,
            },
            padding: [],
            curve: [
                {
                    sqrtPrice: new BN('233334906748540631'),
                    liquidity: new BN('622226417996106429201027821619672729'),
                },
                {
                    sqrtPrice: new BN('79226673521066979257578248091'),
                    liquidity: new BN('1'),
                },
            ],
            preCreatePoolParam: {
                name: 'Example',
                symbol: 'exm',
                poolCreator: admin.publicKey,
                baseMint: baseMint.publicKey,
                uri: '',
            },
        }

        const createPoolTx = await dbcClient.pool.createConfigAndPool(param)

        await executeTransaction(connection, createPoolTx, [
            admin,
            baseMint,
            config,
        ])

        const poolConfigState = await dbcClient.state.getPoolConfig(
            config.publicKey
        )
        pool = deriveDbcPoolAddress(
            poolConfigState.quoteMint,
            baseMint.publicKey,
            config.publicKey
        )
    })

    test('swapV1', async () => {
        // const poolState = await dbcClient.state.getPool(pool)
        // if (!poolState) {
        //     throw new Error(`Pool not found: ${pool.toString()}`)
        // }

        // const currentPoint = await getCurrentPoint(
        //     dbcClient.connection,
        //     poolConfigState.activationType
        // )

        // const swapQuote = await dbcClient.pool.swapQuote({
        //     virtualPool: poolState,
        //     config: poolConfigState,
        //     swapBaseForQuote: false,
        //     amountIn: new BN(1000000000),
        //     slippageBps: 50,
        //     hasReferral: false,
        //     currentPoint,
        // })

        const swapParam = {
            amountIn: new BN(1_000_000_000),
            minimumAmountOut: new BN(0),
            swapBaseForQuote: false,
            owner: user.publicKey,
            pool: pool,
            referralTokenAccount: null,
            payer: user.publicKey,
        }

        const swapTx = await dbcClient.pool.swap(swapParam)

        await executeTransaction(connection, swapTx, [user])
    })

    test('swap2ExactIn', async () => {
        const poolState = await dbcClient.state.getPool(pool)
        if (!poolState) {
            throw new Error(`Pool not found: ${pool.toString()}`)
        }
        const poolConfigState = await dbcClient.state.getPoolConfig(
            poolState.config
        )
        if (!poolConfigState) {
            throw new Error(
                `Pool config not found: ${poolState.config.toString()}`
            )
        }

        const currentPoint = await getCurrentPoint(
            dbcClient.connection,
            poolConfigState.activationType
        )

        const swapQuote = dbcClient.pool.swapQuote2({
            virtualPool: poolState,
            config: poolConfigState,
            swapBaseForQuote: true,
            amountIn: new BN(1000000000),
            slippageBps: 50,
            hasReferral: false,
            currentPoint,
            swapMode: SwapMode.ExactIn,
        })

        console.log(swapQuote.outputAmount.toString())

        const swap2Param: Swap2Param = {
            swapMode: SwapMode.ExactIn,
            swapBaseForQuote: false,
            amountIn: new BN(1000000000),
            minimumAmountOut: swapQuote.minimumAmountOut!,
            owner: user.publicKey,
            pool: pool,
            referralTokenAccount: null,
            payer: user.publicKey,
        }

        const swapTx = await dbcClient.pool.swap2(swap2Param)

        await executeTransaction(connection, swapTx, [user])
    })

    test('swap2PartialFill', async () => {
        const poolState = await dbcClient.state.getPool(pool)
        if (!poolState) {
            throw new Error(`Pool not found: ${pool.toString()}`)
        }
        const poolConfigState = await dbcClient.state.getPoolConfig(
            poolState.config
        )
        if (!poolConfigState) {
            throw new Error(
                `Pool config not found: ${poolState.config.toString()}`
            )
        }

        const currentPoint = await getCurrentPoint(
            dbcClient.connection,
            poolConfigState.activationType
        )

        const swapQuote = dbcClient.pool.swapQuote2({
            virtualPool: poolState,
            config: poolConfigState,
            swapBaseForQuote: false,
            amountIn: new BN(1000000000),
            slippageBps: 50,
            hasReferral: false,
            currentPoint,
            swapMode: SwapMode.PartialFill,
        })

        console.log(swapQuote.outputAmount.toString())

        const swap2Param: Swap2Param = {
            amountIn: new BN(1000000000),
            minimumAmountOut: swapQuote.minimumAmountOut!,
            swapBaseForQuote: false,
            swapMode: SwapMode.PartialFill,
            owner: user.publicKey,
            pool: pool,
            referralTokenAccount: null,
            payer: user.publicKey,
        }

        const swapTx = await dbcClient.pool.swap2(swap2Param)

        await executeTransaction(connection, swapTx, [user])
    }, 8000)

    test('swapVExactOut', async () => {
        const poolState = await dbcClient.state.getPool(pool)
        if (!poolState) {
            throw new Error(`Pool not found: ${pool.toString()}`)
        }
        const poolConfigState = await dbcClient.state.getPoolConfig(
            poolState.config
        )
        if (!poolConfigState) {
            throw new Error(
                `Pool config not found: ${poolState.config.toString()}`
            )
        }

        const currentPoint = await getCurrentPoint(
            dbcClient.connection,
            poolConfigState.activationType
        )

        const swapQuote = dbcClient.pool.swapQuote2({
            virtualPool: poolState,
            config: poolConfigState,
            swapBaseForQuote: false,
            amountOut: new BN(1000000000),
            slippageBps: 50,
            hasReferral: false,
            currentPoint,
            swapMode: SwapMode.ExactOut,
        })

        console.log(swapQuote.outputAmount.toString())

        const swap2Param: Swap2Param = {
            amountOut: new BN(1000000000),
            maximumAmountIn: swapQuote.maximumAmountIn!,
            swapBaseForQuote: false,
            swapMode: SwapMode.ExactOut,
            owner: user.publicKey,
            pool: pool,
            referralTokenAccount: null,
            payer: user.publicKey,
        }

        const swapTx = await dbcClient.pool.swap2(swap2Param)

        await executeTransaction(connection, swapTx, [user])
    })
})
