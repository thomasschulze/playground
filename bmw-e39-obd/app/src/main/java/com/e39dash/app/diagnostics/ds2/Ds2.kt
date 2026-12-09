package com.e39dash.app.diagnostics.ds2

/**
 * BMW DS2 telegrams: `[address] [total length] [payload…] [XOR of all previous bytes]`.
 * Responses carry a status byte as the first payload byte; `0xA0` means OK.
 */
object Ds2 {
    const val DME_ADDRESS = 0x12
    const val STATUS_OK = 0xA0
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
    /** [frame] is the complete response; status-block offsets are indices into it. */
    class Ok(val frame: ByteArray) : Ds2Response

    data class Rejected(val status: Int) : Ds2Response

    data object Corrupt : Ds2Response

    data object NoAnswer : Ds2Response
}

/** The DS2 requests this app sends to the MS43. */
object Ms43Requests {
    /** Identification; used as a cheap "is the DME there" check after connecting. */
    val IDENT: ByteArray = Ds2.telegram(Ds2.DME_ADDRESS, 0x00)
}
