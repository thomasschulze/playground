package com.e39dash.app.diagnostics.link

import com.e39dash.app.diagnostics.io.ByteStream
import com.e39dash.app.diagnostics.io.LinkTimeoutException
import com.e39dash.app.diagnostics.io.readExactly
import java.io.Closeable
import java.io.IOException

/**
 * One DS2 request in, one DS2 response frame out. Implementations hide how the
 * adapter frames the bytes. Calls block; [com.e39dash.app.diagnostics.poll.Ds2Client]
 * serialises them and runs them on an I/O dispatcher.
 */
interface DiagnosticLink : Closeable {
    /** Prepares the adapter (handshake). Throws [IOException] when it is not usable. */
    @Throws(IOException::class)
    fun open()

    /** Sends a complete DS2 telegram and returns the raw response frame (not yet validated). */
    @Throws(IOException::class)
    fun transact(telegram: ByteArray): ByteArray
}

/** BMW's DS2 timing from the MS430DS0 SGBD; [regenMillis] is the pause before the next request. */
data class LinkTiming(
    val responseTimeoutMillis: Long = 2_000,
    val telegramEndMillis: Long = 20,
    val echoTimeoutMillis: Long = 500,
    val regenMillis: Long = 100,
    val retries: Int = 2,
)

/** Reads one DS2 frame: the length byte (index 1) says how many bytes follow. */
internal fun ByteStream.readDs2Frame(timing: LinkTiming): ByteArray {
    val header = readExactly(2, timing.responseTimeoutMillis, timing.telegramEndMillis)
    val length = header[1].toInt() and 0xFF
    if (length < MIN_DS2_LENGTH) throw LinkTimeoutException("implausible DS2 length $length")
    // The telegram-end timeout is tight for Bluetooth, which delivers in bursts; allow one burst gap.
    val rest = readExactly(
        length - 2,
        timing.telegramEndMillis + BLUETOOTH_BURST_MILLIS,
        timing.telegramEndMillis + BLUETOOTH_BURST_MILLIS,
    )
    return header + rest
}

private const val MIN_DS2_LENGTH = 4
private const val BLUETOOTH_BURST_MILLIS = 80L
