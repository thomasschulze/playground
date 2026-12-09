package com.e39dash.app.app

import android.Manifest
import android.graphics.Color
import android.os.Build
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.SystemBarStyle
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.activity.result.contract.ActivityResultContracts
import androidx.activity.viewModels
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.ui.Modifier
import com.e39dash.app.core.ui.DashCanvas
import com.e39dash.app.core.ui.DashTheme

class MainActivity : ComponentActivity() {
    private val container get() = (application as E39DashApplication).container
    private val viewModel: DashViewModel by viewModels { container.viewModelFactory }

    private val permissionLauncher = registerForActivityResult(ActivityResultContracts.RequestMultiplePermissions()) {
        viewModel.refreshDevices()
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        enableEdgeToEdge(
            statusBarStyle = SystemBarStyle.dark(Color.TRANSPARENT),
            navigationBarStyle = SystemBarStyle.dark(Color.TRANSPARENT),
        )
        super.onCreate(savedInstanceState)
        setContent {
            DashTheme {
                E39DashApp(
                    viewModel = viewModel,
                    onPermissionRequest = ::requestPermissions,
                    modifier = Modifier.fillMaxSize().background(DashCanvas),
                )
            }
        }
    }

    override fun onResume() {
        super.onResume()
        viewModel.refreshDevices()
    }

    /** Bluetooth connect is required; the notification permission is optional (status notification only). */
    private fun requestPermissions() {
        val permissions = buildList {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) add(Manifest.permission.BLUETOOTH_CONNECT)
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) add(Manifest.permission.POST_NOTIFICATIONS)
        }
        if (permissions.isEmpty()) viewModel.refreshDevices() else permissionLauncher.launch(permissions.toTypedArray())
    }
}
