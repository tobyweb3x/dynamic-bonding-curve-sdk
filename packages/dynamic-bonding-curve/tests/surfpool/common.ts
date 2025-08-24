import {
    Connection,
    Keypair,
    PublicKey,
    Transaction,
    TransactionInstruction,
    LAMPORTS_PER_SOL,
    SystemProgram,
    sendAndConfirmTransaction,
    ComputeBudgetProgram,
    Signer,
} from '@solana/web3.js'

export async function fundSol(
    connection: Connection,
    from: Keypair,
    receivers: PublicKey[]
) {
    const instructions: TransactionInstruction[] = []
    for (const receiver of receivers) {
        instructions.push(
            SystemProgram.transfer({
                fromPubkey: from.publicKey,
                toPubkey: receiver,
                lamports: BigInt(10_000 * LAMPORTS_PER_SOL),
            })
        )
    }

    let transaction = new Transaction()
    transaction.recentBlockhash = (await connection.getLatestBlockhash())[0]
    transaction.add(...instructions)
    await sendAndConfirmTransaction(connection, transaction, [from])
}

export async function executeTransaction(
    connection: Connection,
    transaction: Transaction,
    signers: Signer[]
) {
    // transaction.add(
    //     ComputeBudgetProgram.setComputeUnitLimit({
    //         units: 400_000,
    //     })
    // )
    transaction.recentBlockhash = (await connection.getLatestBlockhash())[0]
    await sendAndConfirmTransaction(connection, transaction, signers)
}
