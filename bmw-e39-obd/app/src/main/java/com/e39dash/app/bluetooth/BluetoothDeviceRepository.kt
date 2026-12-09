package com.e39dash.app.bluetooth

import android.Manifest
import android.annotation.SuppressLint
import android.bluetooth.BluetoothAdapter
import android.bluetooth.BluetoothManager
import android.content.Context
import android.content.pm.PackageManager
import android.os.Build
import androidx.core.content.ContextCompat
import com.e39dash.app.domain.AdapterDevice
import com.e39dash.app.domain.BluetoothAvailability

/** Lists paired adapters. Pairing itself happens in Android's Bluetooth settings (PIN usually 1234). */
class BluetoothDeviceRepository(private val context: Context) {
    private val adapter: BluetoothAdapter?
        get() = context.getSystemService(BluetoothManager::class.java)?.adapter

    fun availability(): BluetoothAvailability {
        val adapter = adapter ?: return BluetoothAvailability.UNSUPPORTED
        return when {
            !hasConnectPermission(context) -> BluetoothAvailability.PERMISSION_MISSING
            !adapter.isEnabled -> BluetoothAvailability.DISABLED
            else -> BluetoothAvailability.READY
        }
    }

    // Guarded by hasConnectPermission(); lint cannot follow the helper.
    @SuppressLint("MissingPermission")
    fun bondedDevices(): List<AdapterDevice> {
        val adapter = adapter ?: return emptyList()
        if (!hasConnectPermission(context) || !adapter.isEnabled) return emptyList()
        return adapter.bondedDevices.orEmpty()
            .map { AdapterDevice(name = it.name ?: it.address, address = it.address) }
            .sortedBy { it.name.lowercase() }
    }
}

/** BLUETOOTH_CONNECT is a runtime permission from Android 12; before, the install-time BLUETOOTH covers it. */
fun hasConnectPermission(context: Context): Boolean = Build.VERSION.SDK_INT < Build.VERSION_CODES.S ||
    ContextCompat.checkSelfPermission(context, Manifest.permission.BLUETOOTH_CONNECT) ==
    PackageManager.PERMISSION_GRANTED
