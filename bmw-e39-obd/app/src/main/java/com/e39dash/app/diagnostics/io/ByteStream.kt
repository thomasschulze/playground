package com.e39dash.app.diagnostics.io

import java.io.Closeable
import java.io.IOException

/**
 * Byte pipe to the adapter. The Bluetooth socket implements it on Android;
 * keeping it this small keeps the protocol code free of Android types.
 * All calls block and must run off the main thread.
 */
interface ByteStream : Closeable {
    @Throws(IOException::class)
    fun write(bytes: ByteArray)

    /** Next byte (0..255), or `null` when nothing arrived within [timeoutMillis]. */
    @Throws(IOException::class)
    fun readByte(timeoutMillis: Long): Int?

    /** Drops whatever is buffered, so a late answer cannot be mistaken for the next one. */
    @Throws(IOException::class)
    fun discardInput()
}

/** No byte arrived in time. A missing answer is a normal event on the K-line, not a broken link. */
class LinkTimeoutException(message: String) : IOException(message)

/** Reads exactly [count] bytes; the first may take [firstByteTimeoutMillis], the rest [gapTimeoutMillis] each. */
fun ByteStream.readExactly(count: Int, firstByteTimeoutMillis: Long, gapTimeoutMillis: Long): ByteArray {
    val buffer = ByteArray(count)
    for (index in 0 until count) {
        val timeout = if (index == 0) firstByteTimeoutMillis else gapTimeoutMillis
        val byte = readByte(timeout) ?: throw LinkTimeoutException("byte ${index + 1} of $count missing")
        buffer[index] = byte.toByte()
    }
    return buffer
}
