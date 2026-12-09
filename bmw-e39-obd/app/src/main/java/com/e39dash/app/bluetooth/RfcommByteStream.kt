package com.e39dash.app.bluetooth

import android.annotation.SuppressLint
import android.bluetooth.BluetoothManager
import android.bluetooth.BluetoothSocket
import android.content.Context
import android.os.SystemClock
import com.e39dash.app.diagnostics.io.ByteStream
import com.e39dash.app.diagnostics.link.ByteStreamOpener
import java.io.IOException
import java.util.UUID

/**
 * Serial Port Profile socket as a [ByteStream]. Bluetooth input streams have no
 * read timeout, so reads poll [java.io.InputStream.available] until a deadline.
 */
class RfcommByteStream(private val socket: BluetoothSocket) : ByteStream {
    private val input = socket.inputStream
    private val output = socket.outputStream

    override fun write(bytes: ByteArray) {
        output.write(bytes)
        output.flush()
    }

    override fun readByte(timeoutMillis: Long): Int? {
        val deadline = SystemClock.elapsedRealtime() + timeoutMillis
        while (true) {
            if (input.available() > 0) return input.read().takeIf { it >= 0 } ?: throw IOException("stream closed")
            if (SystemClock.elapsedRealtime() >= deadline) return null
            Thread.sleep(POLL_MILLIS)
        }
    }

    override fun discardInput() {
        while (input.available() > 0) input.skip(input.available().toLong())
    }

    override fun close() = socket.close()

    private companion object {
        const val POLL_MILLIS = 2L
    }
}

class RfcommStreamOpener(private val context: Context) : ByteStreamOpener {
    // Guarded by hasConnectPermission(); lint cannot follow the helper.
    @SuppressLint("MissingPermission")
    override fun open(address: String): RfcommByteStream {
        if (!hasConnectPermission(context)) throw IOException("BLUETOOTH_CONNECT not granted")
        val adapter = context.getSystemService(BluetoothManager::class.java)?.adapter
            ?: throw IOException("no Bluetooth adapter")
        val socket = adapter.getRemoteDevice(address).createRfcommSocketToServiceRecord(SERIAL_PORT_PROFILE)
        try {
            socket.connect()
        } catch (error: IOException) {
            runCatching { socket.close() }
            throw error
        }
        return RfcommByteStream(socket)
    }

    private companion object {
        val SERIAL_PORT_PROFILE: UUID = UUID.fromString("00001101-0000-1000-8000-00805F9B34FB")
    }
}
