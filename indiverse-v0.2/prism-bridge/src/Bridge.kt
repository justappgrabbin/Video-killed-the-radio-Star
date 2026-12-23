package prism.bridge

import com.sun.net.httpserver.HttpServer
import java.net.InetSocketAddress

fun main() {
    val prism = Prism()
    val server = HttpServer.create(InetSocketAddress("127.0.0.1", 8765), 0)
    server.createContext("/") { e ->
        var status = 200
        val output = try {
            if (e.requestMethod == "GET" && e.requestURI.path == "/health") """{"ok":true,"engine":"original Kotlin Prism"}"""
            else if (e.requestMethod == "POST" && e.requestURI.path in listOf("/analyze","/visual")) {
                val b = e.requestBody.readNBytes(32769)
                require(b.size <= 32768) { "Request too large" }
                prism.execute(e.requestURI.path, b.toString(Charsets.UTF_8))
            } else { status = 404; prism.error("Not found") }
        } catch (ex: Exception) { status = 400; prism.error(ex.message ?: "Invalid request") }
        val bytes = output.toByteArray(Charsets.UTF_8)
        e.responseHeaders.set("Content-Type", "application/json; charset=utf-8")
        e.sendResponseHeaders(status, bytes.size.toLong())
        e.responseBody.use { it.write(bytes) }
        e.close()
    }
    server.start()
    println("Prism Kotlin bridge on 127.0.0.1:8765")
}
