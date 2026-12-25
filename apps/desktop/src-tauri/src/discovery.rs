//! Finds Seerial servers on the networks of this computer.
//!
//! The server does not announce itself, so the subnet of every network interface (the local
//! network, but also virtual ones like ZeroTier or Tailscale) is scanned for hosts listening on the
//! server port. The webview then checks which of them really are Seerial servers
//! (`/servers/public`).

use std::collections::HashSet;
use std::net::{IpAddr, Ipv4Addr, SocketAddr};
use std::sync::Arc;
use std::time::Duration;

use tokio::net::TcpStream;
use tokio::sync::Semaphore;
use tokio::task::JoinSet;
use tokio::time::timeout;

const CONNECT_TIMEOUT: Duration = Duration::from_millis(700);
/// macOS apps start with 256 file descriptors, so the scan must not open them all at once.
const MAX_PARALLEL_CONNECTIONS: usize = 48;
/// Networks wider than a /24 (a ZeroTier /16...) are scanned only in the /24 of this computer:
/// a whole /16 would be 65 000 connections.
const WIDEST_PREFIX: u32 = 24;

/// A network of this computer and how much its servers are preferred.
struct Network {
    own: Ipv4Addr,
    prefix: u32,
    /// Lower first. The overlay networks reach the server also from outside home, so their
    /// address keeps working when the computer changes of network.
    rank: u8,
}

/// Names the overlay networks give to their interfaces (macOS `feth`, Linux `zt`, Windows
/// "ZeroTier One", Tailscale `tailscale`/`utun` with a 100.64/10 address).
fn is_overlay(name: &str, ip: Ipv4Addr) -> bool {
    let name = name.to_ascii_lowercase();
    let [a, b, ..] = ip.octets();
    let cgnat = a == 100 && (64..=127).contains(&b);
    name.starts_with("zt")
        || name.starts_with("feth")
        || name.contains("zerotier")
        || name.contains("tailscale")
        || cgnat
}

/// Private (and Tailscale's CGNAT) ranges only: a public address is not a home network to scan.
fn is_scannable(ip: Ipv4Addr) -> bool {
    let [a, b, ..] = ip.octets();
    ip.is_private() || (a == 100 && (64..=127).contains(&b))
}

fn networks() -> Vec<Network> {
    let Ok(interfaces) = if_addrs::get_if_addrs() else {
        return Vec::new();
    };

    let mut networks: Vec<Network> = interfaces
        .into_iter()
        .filter(|interface| !interface.is_loopback())
        .filter_map(|interface| match interface.addr {
            if_addrs::IfAddr::V4(v4) if is_scannable(v4.ip) && !v4.ip.is_link_local() => {
                let prefix = u32::from(v4.netmask).count_ones().max(WIDEST_PREFIX);
                Some(Network {
                    own: v4.ip,
                    prefix,
                    rank: if is_overlay(&interface.name, v4.ip) { 0 } else { 1 },
                })
            }
            _ => None,
        })
        .collect();
    networks.sort_by_key(|network| network.rank);
    networks
}

/// The hosts of the network, except the network and broadcast addresses.
fn hosts(network: &Network) -> impl Iterator<Item = Ipv4Addr> {
    let size = 1u32 << (32 - network.prefix);
    let base = u32::from(network.own) & !(size - 1);
    (1..size.saturating_sub(1)).map(move |offset| Ipv4Addr::from(base + offset))
}

/// Addresses (`ip`) of the hosts of the networks of this computer that accept connections on
/// `port`. Those of the overlay networks (ZeroTier, Tailscale) come first.
#[tauri::command]
pub async fn discover_servers(port: u16) -> Vec<String> {
    let networks = networks();
    let own: HashSet<Ipv4Addr> = networks.iter().map(|network| network.own).collect();
    let permits = Arc::new(Semaphore::new(MAX_PARALLEL_CONNECTIONS));
    let mut probes = JoinSet::new();
    let mut seen = HashSet::new();

    for network in &networks {
        for host in hosts(network) {
            if own.contains(&host) || !seen.insert(host) {
                continue;
            }
            let permits = permits.clone();
            let rank = network.rank;
            probes.spawn(async move {
                let _permit = permits.acquire_owned().await.ok()?;
                let address = SocketAddr::new(IpAddr::V4(host), port);
                match timeout(CONNECT_TIMEOUT, TcpStream::connect(address)).await {
                    Ok(Ok(_)) => Some((rank, host)),
                    _ => None,
                }
            });
        }
    }

    let mut found = Vec::new();
    while let Some(result) = probes.join_next().await {
        if let Ok(Some(entry)) = result {
            found.push(entry);
        }
    }
    found.sort();
    found.into_iter().map(|(_, ip)| ip.to_string()).collect()
}
