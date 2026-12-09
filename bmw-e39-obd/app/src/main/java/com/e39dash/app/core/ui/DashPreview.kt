package com.e39dash.app.core.ui

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.Surface
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.tooling.preview.Preview

/** Phone width plus a narrow, large-font variant where clipping shows up first. */
@Preview(name = "Default", widthDp = 360, backgroundColor = DashPalette.Canvas, showBackground = true)
@Preview(
    name = "Large text",
    widthDp = 320,
    fontScale = 1.6f,
    backgroundColor = DashPalette.Canvas,
    showBackground = true,
)
annotation class PreviewDashComponents

@Composable
fun DashPreviewSurface(modifier: Modifier = Modifier, content: @Composable ColumnScope.() -> Unit) {
    DashTheme {
        Surface(modifier = modifier, color = DashCanvas) {
            Column(
                modifier = Modifier.padding(DashSpacing.Medium),
                verticalArrangement = Arrangement.spacedBy(DashSpacing.Medium),
                content = content,
            )
        }
    }
}

@PreviewDashComponents
@Composable
private fun DashComponentsPreview() {
    DashPreviewSurface {
        DashStatusBadge(text = "Live", tone = BadgeTone.LIVE)
        DashStatusBadge(text = "Warte auf Daten", tone = BadgeTone.PENDING)
        DashPillToggle(options = listOf("Fahren", "Motor"), selected = "Fahren", onSelect = {}, label = { it })
        DashCard(emphasis = CardEmphasis.NOTICE) { DashEyebrow("Hinweis") }
        DashPrimaryButton(text = "Demo starten", onClick = {})
        DashSecondaryButton(text = "Trennen", onClick = {})
    }
}
