package com.e39dash.app.core.ui

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.defaultMinSize
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.selection.selectable
import androidx.compose.foundation.selection.selectableGroup
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.unit.dp

/** Card on surface 1 with a hairline border. Pass [borderColor] to flag a state (e.g. an error). */
@Composable
fun DashCard(
    modifier: Modifier = Modifier,
    borderColor: Color = DashHairline,
    contentPadding: PaddingValues = PaddingValues(DashSpacing.Medium),
    content: @Composable ColumnScope.() -> Unit,
) {
    Column(
        modifier = modifier
            .background(DashSurface1, DashShapes.Card)
            .border(1.dp, borderColor, DashShapes.Card)
            .padding(contentPadding),
        verticalArrangement = Arrangement.spacedBy(DashSpacing.Small),
        content = content,
    )
}

/** The one lavender action on a screen. */
@Composable
fun DashPrimaryButton(text: String, onClick: () -> Unit, modifier: Modifier = Modifier, enabled: Boolean = true) {
    Button(
        onClick = onClick,
        modifier = modifier.defaultMinSize(minHeight = DashSpacing.TouchTarget),
        enabled = enabled,
        shape = DashShapes.Control,
        contentPadding = ButtonPadding,
    ) {
        Text(text, style = MaterialTheme.typography.labelLarge)
    }
}

/** Charcoal button with a hairline border for secondary actions. */
@Composable
fun DashSecondaryButton(text: String, onClick: () -> Unit, modifier: Modifier = Modifier, enabled: Boolean = true) {
    OutlinedButton(
        onClick = onClick,
        modifier = modifier.defaultMinSize(minHeight = DashSpacing.TouchTarget),
        enabled = enabled,
        shape = DashShapes.Control,
        border = BorderStroke(1.dp, DashHairline),
        colors = ButtonDefaults.outlinedButtonColors(containerColor = DashSurface1, contentColor = DashInk),
        contentPadding = ButtonPadding,
    ) {
        Text(text, style = MaterialTheme.typography.labelLarge)
    }
}

/** Pill toggle: the selected option lifts onto surface 2 (DESIGN.md tab spec). */
@Composable
fun DashPillToggle(labels: List<String>, selectedIndex: Int, onSelect: (Int) -> Unit, modifier: Modifier = Modifier) {
    Row(
        modifier = modifier
            .border(1.dp, DashHairline, DashShapes.Pill)
            .padding(DashSpacing.Tight)
            .selectableGroup(),
        horizontalArrangement = Arrangement.spacedBy(DashSpacing.Tight),
    ) {
        labels.forEachIndexed { index, label ->
            val selected = index == selectedIndex
            Box(
                modifier = Modifier
                    .defaultMinSize(minHeight = 36.dp)
                    .background(if (selected) DashSurface2 else Color.Transparent, DashShapes.Pill)
                    .selectable(selected = selected, role = Role.Tab, onClick = { onSelect(index) })
                    .padding(horizontal = 14.dp, vertical = 6.dp),
                contentAlignment = Alignment.Center,
            ) {
                Text(
                    text = label,
                    style = MaterialTheme.typography.labelLarge,
                    color = if (selected) DashInk else DashInkSubtle,
                )
            }
        }
    }
}

/** Small status pill with a coloured dot. */
@Composable
fun DashStatusBadge(text: String, dotColor: Color, modifier: Modifier = Modifier) {
    Row(
        modifier = modifier
            .background(DashSurface2, DashShapes.Pill)
            .padding(horizontal = DashSpacing.Small, vertical = 2.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(6.dp),
    ) {
        Box(Modifier.size(6.dp).background(dotColor, DashShapes.Dot))
        Text(text, style = MaterialTheme.typography.bodySmall, color = DashInkMuted)
    }
}

/** Small uppercase-free section label with Linear's slight positive tracking. */
@Composable
fun DashEyebrow(text: String, modifier: Modifier = Modifier) {
    Text(text, modifier = modifier, style = MaterialTheme.typography.labelMedium, color = DashInkSubtle)
}

private val ButtonPadding = PaddingValues(horizontal = 14.dp, vertical = 8.dp)
