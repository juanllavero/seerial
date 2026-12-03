//! Finds Seerial servers on the local network.
//!
//! The server does not announce itself, so the /24 subnet of this computer is scanned for
//! hosts listening on the server port. The webview then checks which of them really are
//! Seerial servers (`/servers/public`).

use std::net::{IpAddr, Ipv4Addr, SocketAddr, UdpSocket};
use std::sync::Arc;
use std::time::Duration;

use tokio::net::TcpStream;
use tokio::sync::Semaphore;
use tokio::task::JoinSet;
use tokio::time::timeout;

const CONNECT_TIMEOUT: Duration = Duration::from_millis(700);
/// macOS apps start with 256 file descriptors, so the scan must not open them all at once.
const MAX_PARALLEL_CONNECTIONS: usize = 48;

/// The IPv4 address used to reach the local network (no packet is sent).
fn local_ipv4() -> Option<Ipv4Addr> {
    let socket = UdpSocket::bind("0.0.0.0:0").ok()?;
    socket.connect("192.0.2.1:9").ok()?;
    match socket.local_addr().ok()?.ip() {
        IpAddr::V4(ip) if !ip.is_loopback() && !ip.is_unspecified() => Some(ip),
        _ => None,
    }
}

/// Addresses (`ip`) of the hosts of the local network that accept connections on `port`.
#[tauri::command]
pub async fn discover_servers(port: u16) -> Vec<String> {
    let Some(local) = local_ipv4() else {
        return Vec::new();
    };

    let [a, b, c, own] = local.octets();
    let permits = Arc::new(Semaphore::new(MAX_PARALLEL_CONNECTIONS));
    let mut probes = JoinSet::new();

    for host in (1..=254u8).filter(|host| *host != own) {
        let permits = permits.clone();
        probes.spawn(async move {
            let _permit = permits.acquire_owned().await.ok()?;
            let address = SocketAddr::new(IpAddr::V4(Ipv4Addr::new(a, b, c, host)), port);
            match timeout(CONNECT_TIMEOUT, TcpStream::connect(address)).await {
                Ok(Ok(_)) => Some(address.ip().to_string()),
                _ => None,
            }
        });
    }

    let mut found = Vec::new();
    while let Some(result) = probes.join_next().await {
        if let Ok(Some(ip)) = result {
            found.push(ip);
        }
    }
    found.sort();
    found
}
