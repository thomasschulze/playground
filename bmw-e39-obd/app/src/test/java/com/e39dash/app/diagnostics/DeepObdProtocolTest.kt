package com.e39dash.app.diagnostics

import com.e39dash.app.diagnostics.ds2.hexBytes
import com.e39dash.app.diagnostics.link.DeepObdProtocol
import com.e39dash.app.diagnostics.link.DeepObdProtocol.AdapterInfo
import com.e39dash.app.diagnostics.link.DeepObdProtocol.HandshakeResult
import org.junit.Assert.assertArrayEquals
import org.junit.Assert.assertEquals
import org.junit.Test

class DeepObdProtocolTest {
    private val ident = hexBytes("12 04 00 16")

    @Test
    fun `wraps a DS2 telegram for firmware older than version 8`() {
        val wrapped = DeepObdProtocol.wrap(ident, AdapterInfo(type = 2, version = 7))

        // header, type 0, 4800 (= 9600 / 2), NO_ECHO|EVEN, inter-byte 0, length 4, telegram, sum
        assertArrayEquals(hexBytes("00 00 12 C0 21 00 00 04 12 04 00 16 23"), wrapped)
    }

    @Test
    fun `wraps a DS2 telegram for firmware version 8 and newer`() {
        val wrapped = DeepObdProtocol.wrap(ident, AdapterInfo(type = 2, version = 0x0B))

        assertArrayEquals(hexBytes("00 02 12 C0 21 00 00 3C 00 04 12 04 00 16 61"), wrapped)
    }

    @Test
    fun `classifies the firmware answer`() {
        val request = DeepObdProtocol.firmwareRequest

        assertEquals(
            HandshakeResult.Recognised(AdapterInfo(type = 2, version = 0x0B)),
            DeepObdProtocol.parseFirmwareResponse(request, request + firmwareResponse(version = 0x0B)),
        )
        assertEquals(
            HandshakeResult.UnsupportedVersion(AdapterInfo(type = 2, version = 0x02)),
            DeepObdProtocol.parseFirmwareResponse(request, request + firmwareResponse(version = 0x02)),
        )
        assertEquals(
            HandshakeResult.ChecksumMismatch,
            DeepObdProtocol.parseFirmwareResponse(request, request + firmwareResponse(0x0B).also { it[8] = 0 }),
        )
        assertEquals(
            HandshakeResult.EchoMismatch,
            DeepObdProtocol.parseFirmwareResponse(request, ByteArray(request.size) + firmwareResponse(0x0B)),
        )
    }

    private fun firmwareResponse(version: Int): ByteArray {
        val response = hexBytes("82 F1 F1 FD 00 02 00 00 00")
        response[7] = version.toByte()
        response[8] = response.dropLast(1).sumOf { it.toInt() and 0xFF }.toByte()
        return response
    }
}
