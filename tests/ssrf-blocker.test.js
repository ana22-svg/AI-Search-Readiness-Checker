import { describe, it, expect } from "vitest";
import {
  isPrivateIpv4,
  isPrivateIpv6,
  isPrivateIp,
  assertSafeUrl,
} from "@/lib/ssrf";

describe("SSRF Blocker & IP Protection", () => {
  describe("IPv4 Private & Reserved Address Detection", () => {
    it("flags loopback 127.0.0.1 and 127.x.x.x as private", () => {
      expect(isPrivateIpv4("127.0.0.1")).toBe(true);
      expect(isPrivateIpv4("127.1.2.3")).toBe(true);
    });

    it("flags 10.0.0.0/8 private range", () => {
      expect(isPrivateIpv4("10.0.0.1")).toBe(true);
      expect(isPrivateIpv4("10.255.255.255")).toBe(true);
    });

    it("flags 172.16.0.0/12 private range", () => {
      expect(isPrivateIpv4("172.16.0.1")).toBe(true);
      expect(isPrivateIpv4("172.31.255.254")).toBe(true);
      expect(isPrivateIpv4("172.15.0.1")).toBe(false); // public
      expect(isPrivateIpv4("172.32.0.1")).toBe(false); // public
    });

    it("flags 192.168.0.0/16 private range", () => {
      expect(isPrivateIpv4("192.168.0.1")).toBe(true);
      expect(isPrivateIpv4("192.168.1.100")).toBe(true);
    });

    it("flags AWS/GCP/Azure link-local metadata address 169.254.169.254", () => {
      expect(isPrivateIpv4("169.254.169.254")).toBe(true);
      expect(isPrivateIpv4("169.254.1.1")).toBe(true);
    });

    it("flags 0.0.0.0/8 and broadcast/multicast ranges", () => {
      expect(isPrivateIpv4("0.0.0.0")).toBe(true);
      expect(isPrivateIpv4("224.0.0.1")).toBe(true);
      expect(isPrivateIpv4("255.255.255.255")).toBe(true);
    });

    it("correctly identifies public IPv4 addresses", () => {
      expect(isPrivateIpv4("8.8.8.8")).toBe(false);
      expect(isPrivateIpv4("1.1.1.1")).toBe(false);
      expect(isPrivateIpv4("93.184.216.34")).toBe(false);
    });
  });

  describe("IPv6 Private & Reserved Address Detection", () => {
    it("flags IPv6 loopback ::1 and unspecified ::", () => {
      expect(isPrivateIpv6("::1")).toBe(true);
      expect(isPrivateIpv6("::")).toBe(true);
    });

    it("flags IPv4-mapped IPv6 loopback addresses", () => {
      expect(isPrivateIpv6("::ffff:127.0.0.1")).toBe(true);
      expect(isPrivateIpv6("::ffff:192.168.1.1")).toBe(true);
      expect(isPrivateIpv6("::ffff:8.8.8.8")).toBe(false);
    });

    it("flags unique local addresses fc00:: and fd00::", () => {
      expect(isPrivateIpv6("fc00::1")).toBe(true);
      expect(isPrivateIpv6("fd12:3456:789a::1")).toBe(true);
    });

    it("flags link-local unicast fe80::", () => {
      expect(isPrivateIpv6("fe80::1")).toBe(true);
    });
  });

  describe("Hostname and Domain Blocklist", () => {
    it("blocks localhost, 127.0.0.1 literal, and cloud metadata hostnames", async () => {
      await expect(assertSafeUrl("http://localhost/admin")).rejects.toThrow(
        /blocked \(private or loopback address\)/
      );
      await expect(assertSafeUrl("http://127.0.0.1:80/status")).rejects.toThrow(
        /blocked/
      );
      await expect(
        assertSafeUrl("http://metadata.google.internal/computeMetadata")
      ).rejects.toThrow(/blocked/);
    });

    it("blocks internal and reserved TLD suffixes (.internal, .local, .lan)", async () => {
      await expect(assertSafeUrl("http://service.local/api")).rejects.toThrow(
        /internal or reserved TLD/
      );
      await expect(assertSafeUrl("http://cluster.internal/info")).rejects.toThrow(
        /internal or reserved TLD/
      );
      await expect(assertSafeUrl("http://router.lan/admin")).rejects.toThrow(
        /internal or reserved TLD/
      );
    });
  });
});
