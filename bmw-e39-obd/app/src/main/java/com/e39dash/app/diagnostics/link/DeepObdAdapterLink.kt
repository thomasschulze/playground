package com.e39dash.app.diagnostics.link

import com.e39dash.app.diagnostics.io.ByteStream
import com.e39dash.app.diagnostics.io.readExactly
import java.io.IOException

/**
 * ELM327 hardware with the EdiabasLib replacement firmware ("Deep OBD" adapter).
 *
 * **Experimental:** built from EdiabasLib's `EdCustomAdapterCommon` source, not
 * yet tried against a real adapter. Verify in Phase 2 (see PLAN.md) before
 * relying on it; the raw K-line link is the fully specified path.
 */
class DeepObdAdapterLink(private val stream: ByteStream, private val timing: LinkTiming) : DiagnosticLink {
    private var adapter: DeepObdProtocol.AdapterInfo? = null

    override fun open() {
        stream.discardInput()
        val request = DeepObdProtocol.firmwareRequest
        stream.write(request)
        val answer = stream.readExactly(
            request.size + DeepObdProtocol.FIRMWARE_RESPONSE_LENGTH,
            timing.responseTimeoutMillis,
            timing.echoTimeoutMillis,
        )
        adapter = when (val handshake = DeepObdProtocol.parseFirmwareResponse(request, answer)) {
            is DeepObdProtocol.HandshakeResult.Recognised -> handshake.adapter

            is DeepObdProtocol.HandshakeResult.UnsupportedVersion ->
                throw AdapterHandshakeException(AdapterProblem.FIRMWARE_TOO_OLD)

            DeepObdProtocol.HandshakeResult.EchoMismatch, DeepObdProtocol.HandshakeResult.ChecksumMismatch ->
                throw AdapterHandshakeException(AdapterProblem.NOT_RECOGNISED)
        }
    }

    override fun transact(telegram: ByteArray): ByteArray {
        val info = adapter ?: throw IOException("adapter not opened")
        stream.discardInput()
        stream.write(DeepObdProtocol.wrap(telegram, info))
        // The firmware suppresses the K-line echo (NO_ECHO flag) and forwards the DME answer as is.
        return stream.readDs2Frame(timing)
    }

    override fun close() = stream.close()
}

/** Why an adapter could not be used, independent of the adapter type. */
enum class AdapterProblem {
    /** The adapter does not answer like the chosen adapter type. */
    NOT_RECOGNISED,

    /** The right adapter, but its firmware is too old. */
    FIRMWARE_TOO_OLD,
}

class AdapterHandshakeException(val problem: AdapterProblem) : IOException("adapter handshake failed: $problem")

/** Byte layout of the EdiabasLib custom adapter protocol (pure, unit-tested). */
object DeepObdProtocol {
    const val FIRMWARE_RESPONSE_LENGTH = 9
    private const val DS2_BAUD = 9600
    private const val FLAG_PARITY_EVEN = 0x01
    private const val FLAG_NO_ECHO = 0x20
    private const val KWP1281_TIMEOUT = 60
    private const val EXTENDED_TELEGRAM_VERSION = 0x0008
    private const val MIN_ADAPTER_TYPE = 0x0002
    private const val MIN_ADAPTER_VERSION = 0x0003

    data class AdapterInfo(val type: Int, val version: Int)

    /** Outcome of the firmware handshake. */
    sealed interface HandshakeResult {
        data class Recognised(val adapter: AdapterInfo) : HandshakeResult

        sealed interface Failure : HandshakeResult

        /** The answer did not start with our request: not an EdiabasLib firmware. */
        data object EchoMismatch : Failure

        data object ChecksumMismatch : Failure

        /** A Deep OBD adapter, but its firmware predates K-line telegrams. */
        data class UnsupportedVersion(val adapter: AdapterInfo) : Failure
    }

    /** "Read firmware version": `82 F1 F1 FD FD <sum>`. Fresh array per call. */
    val firmwareRequest: ByteArray
        get() = withSum(byteArrayOf(0x82.toByte(), 0xF1.toByte(), 0xF1.toByte(), 0xFD.toByte(), 0xFD.toByte()))

    /** [answer] is the adapter's echo of [request] followed by its 9-byte response. */
    fun parseFirmwareResponse(request: ByteArray, answer: ByteArray): HandshakeResult {
        val echoOk = answer.size >= request.size + FIRMWARE_RESPONSE_LENGTH &&
            answer.copyOfRange(0, request.size).contentEquals(request)
        if (!echoOk) return HandshakeResult.EchoMismatch
        val response = answer.copyOfRange(request.size, request.size + FIRMWARE_RESPONSE_LENGTH)
        if (additiveSum(response, response.size - 1) != response.last()) return HandshakeResult.ChecksumMismatch
        val info = AdapterInfo(type = word(response, 4), version = word(response, 6))
        val supported = info.type >= MIN_ADAPTER_TYPE && info.version >= MIN_ADAPTER_VERSION
        return if (supported) HandshakeResult.Recognised(info) else HandshakeResult.UnsupportedVersion(info)
    }

    /** Wraps a DS2 telegram in the adapter's K-line telegram: 9600 baud, even parity, echo suppressed. */
    fun wrap(telegram: ByteArray, adapter: AdapterInfo): ByteArray {
        val extended = adapter.version >= EXTENDED_TELEGRAM_VERSION
        val baudHalf = DS2_BAUD / 2
        val header = mutableListOf(
            0x00,
            if (extended) 0x02 else 0x00,
            baudHalf shr 8,
            baudHalf and 0xFF,
            FLAG_NO_ECHO or FLAG_PARITY_EVEN,
        )
        if (extended) header += listOf(0x00, 0x00, KWP1281_TIMEOUT) else header += 0x00
        header += listOf(telegram.size shr 8, telegram.size and 0xFF)
        return withSum(ByteArray(header.size) { header[it].toByte() } + telegram)
    }

    private fun word(bytes: ByteArray, index: Int) =
        ((bytes[index].toInt() and 0xFF) shl 8) or (bytes[index + 1].toInt() and 0xFF)

    private fun additiveSum(bytes: ByteArray, length: Int): Byte {
        var sum = 0
        for (index in 0 until length) sum += bytes[index].toInt() and 0xFF
        return sum.toByte()
    }

    private fun withSum(bytes: ByteArray): ByteArray = bytes + additiveSum(bytes, bytes.size)
}
