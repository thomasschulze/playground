package com.e39dash.app.app

import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Modifier
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.e39dash.app.domain.ConnectionTarget
import com.e39dash.app.domain.SessionState
import com.e39dash.app.feature.connect.ConnectScreen
import com.e39dash.app.feature.dashboard.DashboardScreen

/** Routes between connecting and the live dashboard; screens get plain values and callbacks. */
@Composable
fun E39DashApp(viewModel: DashViewModel, onPermissionRequest: () -> Unit, modifier: Modifier = Modifier) {
    val session by viewModel.sessionState.collectAsStateWithLifecycle()
    val availability by viewModel.availability.collectAsStateWithLifecycle()
    val devices by viewModel.devices.collectAsStateWithLifecycle()
    val selectedAdapterKind by viewModel.selectedAdapterKind.collectAsStateWithLifecycle()

    when (val state = session) {
        is SessionState.Live -> DashboardScreen(
            snapshot = state.snapshot,
            isDemo = state.target == ConnectionTarget.Demo,
            onDisconnect = viewModel::disconnect,
            modifier = modifier,
        )

        else -> ConnectScreen(
            sessionState = state,
            availability = availability,
            devices = devices,
            selectedAdapterKind = selectedAdapterKind,
            onAdapterKindSelect = viewModel::selectAdapterKind,
            onDeviceConnect = viewModel::connect,
            onDemoStart = viewModel::startDemo,
            onPermissionRequest = onPermissionRequest,
            modifier = modifier,
        )
    }
}
