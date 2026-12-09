package com.e39dash.app.diagnostics.ds2

import java.io.IOException

/**
 * BMW DS2 telegrams: `[address] [total length] [payload…] [XOR of all previous bytes]`.
 * Responses carry a status byte as the first payload byte; `0xA0` means OK.
 */
object Ds2 {
    const val DME_ADDRESS = 0x12
    const val STATUS_OK = 0xA0

    /** Address, length, one payload byte and the checksum. */
    const val MIN_FRAME_LENGTH = 4

    fun telegram(address: Int, vararg payload: Int): ByteArray {
        val length = payload.size + 3
        val frame = ByteArray(length)
        frame[0] = address.toByte()
        frame[1] = length.toByte()
        payload.forEachIndexed { index, value -> frame[index + 2] = value.toByte() }
        frame[length - 1] = xorChecksum(frame, length - 1)
        return frame
    }

    fun xorChecksum(bytes: ByteArray, length: Int = bytes.size): Byte {
        var checksum = 0
        for (index in 0 until length) checksum = checksum xor (bytes[index].toInt() and 0xFF)
        return checksum.toByte()
    }

    fun parse(frame: ByteArray, expectedAddress: Int): Ds2Response {
        if (frame.size < MIN_FRAME_LENGTH) return Ds2Response.Corrupt
        val declaredLength = frame[1].toInt() and 0xFF
        val addressMatches = (frame[0].toInt() and 0xFF) == expectedAddress
        val checksumMatches = xorChecksum(frame, frame.size - 1) == frame.last()
        val status = frame[2].toInt() and 0xFF
        return when {
            declaredLength != frame.size || !addressMatches || !checksumMatches -> Ds2Response.Corrupt
            status != STATUS_OK -> Ds2Response.Rejected(status)
            else -> Ds2Response.Ok(frame)
        }
    }
}

sealed interface Ds2Response {
    /** [frame] is the complete response; status-block byte indices point into it. */
    class Ok(val frame: ByteArray) : Ds2Response

    data class Rejected(val status: Int) : Ds2Response

    data object Corrupt : Ds2Response

    data object NoAnswer : Ds2Response
}

/** Bytes arrived, but they cannot be a DS2 frame (e.g. an impossible length byte). */
class MalformedFrameException(message: String) : IOException(message)

/** Parses space-separated hex bytes, e.g. `"12 05 0B 03 1F"`. For captures and tests. */
fun hexBytes(text: String): ByteArray = text.trim().split(Regex("\\s+")).map { it.toInt(16).toByte() }.toByteArray()
