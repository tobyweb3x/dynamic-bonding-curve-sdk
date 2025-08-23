import { clusterApiUrl, Connection, Keypair, LAMPORTS_PER_SOL, PublicKey } from '@solana/web3.js'
import { expect, test, describe, beforeEach } from 'bun:test'
import {
    DynamicBondingCurveClient,
    getCurrentPoint,
    Swap2Param,
    SwapMode,
} from '../../src'
import { BN } from 'bn.js'
import { executeTransaction, fundSol } from './common'

describe('Swap Tests', () => {
    let admin: Keypair
    let operator: Keypair
    let partner: Keypair
    let user: Keypair
    let poolCreator: Keypair
    let dbcClient: DynamicBondingCurveClient
    let config: PublicKey
    let pool: PublicKey
    const connection = new Connection('http://127.0.0.1:8899')

    beforeEach(async () => {
        admin = Keypair.generate()
        operator = Keypair.generate()
        partner = Keypair.generate()
        user = Keypair.generate()
        poolCreator = Keypair.generate()
        config = new PublicKey('CpFPkZUNjUa5bcoASGWHCCYpx6j8HKmcziWr69BY9brb')
        pool = new PublicKey('JBRFeG2d1xd65gSUDWsfRT9eRu126HfXcPYj6rBYvRiM') // SOL <> FGN27LjGn4KC8rtLvHvYNCwHoDX2Lej9ZWDp3EBinMPw
        const receivers = [
            operator.publicKey,
            partner.publicKey,
            user.publicKey,
            poolCreator.publicKey,
        ]
        await connection.requestAirdrop(admin.publicKey, 99_800*LAMPORTS_PER_SOL)
        await fundSol(connection, admin, receivers)
        dbcClient = new DynamicBondingCurveClient(connection, 'confirmed')
    })

    test('swapV1', async () => {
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

        const swapQuote = await dbcClient.pool.swapQuote({
            virtualPool: poolState,
            config: poolConfigState,
            swapBaseForQuote: false,
            amountIn: new BN(1000000000),
            slippageBps: 50,
            hasReferral: false,
            currentPoint,
        })

        const swapParam = {
            amountIn: new BN(1000000000),
            minimumAmountOut: new BN(0),
            swapBaseForQuote: false,
            owner: user.publicKey,
            pool: pool,
            referralTokenAccount: null,
            payer: user.publicKey,
        }

        const swapTx = await dbcClient.pool.swap(swapParam)

        executeTransaction(connection, swapTx, [user])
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

        const swapQuote = await dbcClient.pool.swapQuote2({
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

        executeTransaction(connection, swapTx, [user])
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

        const swapQuote = await dbcClient.pool.swapQuote2({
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

        executeTransaction(connection, swapTx, [user])
    })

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

        const swapQuote = await dbcClient.pool.swapQuote2({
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

        executeTransaction(connection, swapTx, [user])
    })
})
