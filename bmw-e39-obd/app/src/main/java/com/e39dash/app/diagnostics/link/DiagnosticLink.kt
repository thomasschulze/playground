package com.e39dash.app.diagnostics.link

import com.e39dash.app.diagnostics.ds2.Ds2
import com.e39dash.app.diagnostics.ds2.MalformedFrameException
import com.e39dash.app.diagnostics.io.ByteStream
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

/**
 * DS2 timing. Defaults follow BMW's MS430DS0 SGBD: `TimeoutStd` (response),
 * `TimeoutTelEnd` (inter-byte), regeneration time and `xreps`.
 */
data class LinkTiming(
    val responseTimeoutMillis: Long = 2_000,
    val interByteTimeoutMillis: Long = 20,
    val echoTimeoutMillis: Long = 500,
    val regenerationPauseMillis: Long = 100,
    val maxRetries: Int = 2,
)

/** Reads one DS2 frame: the length byte (index 1) says how many bytes follow. */
internal fun ByteStream.readDs2Frame(timing: LinkTiming): ByteArray {
    val header = readExactly(2, timing.responseTimeoutMillis, timing.interByteTimeoutMillis)
    val length = header[1].toInt() and 0xFF
    if (length < Ds2.MIN_FRAME_LENGTH) throw MalformedFrameException("implausible DS2 length $length")
    // The inter-byte timeout is tight for Bluetooth, which delivers in bursts; allow one burst gap.
    val gap = timing.interByteTimeoutMillis + BLUETOOTH_BURST_MILLIS
    return header + readExactly(length - 2, gap, gap)
}

private const val BLUETOOTH_BURST_MILLIS = 80L
