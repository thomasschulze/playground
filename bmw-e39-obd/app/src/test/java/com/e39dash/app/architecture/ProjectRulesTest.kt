package com.e39dash.app.architecture

import java.io.File
import org.junit.Assert.assertTrue
import org.junit.Test

/** Package boundaries the compiler cannot see (see CLAUDE.md). Dependencies point inward to `domain`. */
class ProjectRulesTest {
    private val root = File("src/main/java/com/e39dash/app")

    @Test
    fun `protocol, domain and session code stay free of Android`() {
        assertNoImports(listOf("domain", "diagnostics", "session"), listOf("import android.", "import androidx."))
    }

    @Test
    fun `inner layers do not depend on outer ones`() {
        assertNoImports(
            listOf("domain"),
            app("diagnostics", "session", "bluetooth", "service", "app", "feature", "core"),
        )
        assertNoImports(listOf("diagnostics"), app("session", "bluetooth", "service", "app", "feature", "core"))
        assertNoImports(listOf("session"), app("bluetooth", "service", "app", "feature", "core"))
        assertNoImports(listOf("bluetooth", "service"), app("feature"))
    }

    @Test
    fun `screens use only core and domain`() {
        assertNoImports(listOf("feature", "core"), app("app", "bluetooth", "diagnostics", "service", "session"))
    }

    private fun app(vararg packages: String) = packages.map { "import com.e39dash.app.$it." }

    private fun assertNoImports(packages: List<String>, forbidden: List<String>) {
        assertTrue("source root not found: ${root.absolutePath}", root.isDirectory)
        val violations = packages.flatMap { pkg ->
            File(root, pkg).walk().filter { it.extension == "kt" }.flatMap { file ->
                file.readLines().filter { line -> forbidden.any { line.startsWith(it) } }.map { "${file.name}: $it" }
            }
        }
        assertTrue("Forbidden imports:\n" + violations.joinToString("\n"), violations.isEmpty())
    }
}
