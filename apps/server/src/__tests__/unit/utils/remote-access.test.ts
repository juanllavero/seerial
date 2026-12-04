/**
 * @jest-environment node
 */
import { decideRemoteAccess, isLocalNetworkAddress } from '@/utils/remoteAccess';

const allowed = { allowRemoteConnections: true };
const disabled = { allowRemoteConnections: false };

describe('remote access', () => {
  it('treats this computer and the private ranges as the local network', () => {
    for (const ip of [
      '127.0.0.1',
      '::1',
      '::ffff:127.0.0.1',
      '192.168.1.45',
      '::ffff:192.168.1.45',
      '10.110.187.16',
      '172.20.0.5',
      '169.254.10.1',
      '100.101.102.103',
      'fe80::1%eth0',
      'fd12:3456::1',
    ]) {
      expect(isLocalNetworkAddress(ip)).toBe(true);
    }
  });

  it('treats public addresses as remote', () => {
    for (const ip of ['8.8.8.8', '::ffff:81.33.10.2', '172.32.0.1', '2001:4860:4860::8888', '']) {
      expect(isLocalNetworkAddress(ip)).toBe(false);
    }
  });

  it('blocks remote addresses when remote connections are off, never the local network', () => {
    expect(decideRemoteAccess('81.33.10.2', disabled)).toBe('remote-disabled');
    expect(decideRemoteAccess('::ffff:81.33.10.2', disabled)).toBe('remote-disabled');
    expect(decideRemoteAccess('192.168.1.45', disabled)).toBe('local');
    expect(decideRemoteAccess('127.0.0.1', disabled)).toBe('local');
  });

  it('blocks remote addresses while the config is not loaded', () => {
    expect(decideRemoteAccess('81.33.10.2', null)).toBe('remote-disabled');
    expect(decideRemoteAccess('192.168.1.45', null)).toBe('local');
  });

  it('lets remote addresses in when allowed, through the IP filter', () => {
    expect(decideRemoteAccess('81.33.10.2', allowed)).toBe('remote-allowed');

    const whitelist = {
      ...allowed,
      remoteIpFilter: '81.33.10.0/24, 2001:db8::/32',
      remoteIpFilterMode: 'whitelist',
    };
    expect(decideRemoteAccess('81.33.10.2', whitelist)).toBe('remote-allowed');
    expect(decideRemoteAccess('2001:db8:1::5', whitelist)).toBe('remote-allowed');
    expect(decideRemoteAccess('81.33.11.2', whitelist)).toBe('filtered');
    // The filter is for remote addresses: the local network is never filtered
    expect(decideRemoteAccess('192.168.1.45', whitelist)).toBe('local');

    const blacklist = { ...allowed, remoteIpFilter: '81.33.10.2', remoteIpFilterMode: 'blacklist' };
    expect(decideRemoteAccess('81.33.10.2', blacklist)).toBe('filtered');
    expect(decideRemoteAccess('81.33.10.3', blacklist)).toBe('remote-allowed');
  });

  it('ignores filter entries that are not IPs or ranges', () => {
    const config = {
      ...allowed,
      remoteIpFilter: '(a+)+$, 81.33.10.2',
      remoteIpFilterMode: 'whitelist',
    };
    expect(decideRemoteAccess('81.33.10.2', config)).toBe('remote-allowed');
    expect(decideRemoteAccess('81.33.10.3', config)).toBe('filtered');
  });
});
