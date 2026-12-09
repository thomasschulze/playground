package com.e39dash.app.diagnostics

import com.e39dash.app.diagnostics.link.DeepObdProtocol
import com.e39dash.app.diagnostics.link.DeepObdProtocol.AdapterInfo
import com.e39dash.app.diagnostics.link.SimulatedLink
import org.junit.Assert.assertArrayEquals
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

class DeepObdProtocolTest {
    private val ident = SimulatedLink.hex("12 04 00 16")

    @Test
    fun `wraps a DS2 telegram for firmware older than version 8`() {
        val wrapped = DeepObdProtocol.wrap(ident, AdapterInfo(type = 2, version = 7))

        // header, type 0, 4800 (= 9600 / 2), NO_ECHO|EVEN, inter-byte 0, length 4, telegram, sum
        assertArrayEquals(SimulatedLink.hex("00 00 12 C0 21 00 00 04 12 04 00 16 23"), wrapped)
    }

    @Test
    fun `wraps a DS2 telegram for firmware version 8 and newer`() {
        val wrapped = DeepObdProtocol.wrap(ident, AdapterInfo(type = 2, version = 0x0B))

        assertArrayEquals(SimulatedLink.hex("00 02 12 C0 21 00 00 3C 00 04 12 04 00 16 61"), wrapped)
    }

    @Test
    fun `reads type and version from the firmware answer`() {
        val request = DeepObdProtocol.FIRMWARE_REQUEST
        val response = SimulatedLink.hex("82 F1 F1 FD 00 02 00 0B 00")
        response[response.size - 1] = response.dropLast(1).sumOf { it.toInt() and 0xFF }.toByte()

        assertEquals(
            AdapterInfo(type = 2, version = 0x0B),
            DeepObdProtocol.parseFirmwareResponse(
                request,
                request + response,
            ),
        )
        assertNull(DeepObdProtocol.parseFirmwareResponse(request, request + response.copyOf().also { it[8] = 0 }))
    }
}
