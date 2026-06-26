# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Changed

- 移除节点去重功能，合并时保留所有上游节点。

## [1.0.0] - 2026-06-25

### Added

- 首次公开发布。
- 支持 Clash 与 v2ray (vmess / trojan / ss) 订阅格式的解析与合并。
- 基于 URL path 的 Token 访问控制。
- 端点：`/{token}/sub`、`/{token}/sub?name=xxx`、`/{token}/list`、`/{token}/info`。
- 5 分钟 `Cache-Control`，减少上游请求。
- 节点来源在 Clash 输出中以节点名标记，便于识别来源机场。

[Unreleased]: https://github.com/ac227/sub-hub/compare/v1.0.0...HEAD
[1.0.0]: https://github.com/ac227/sub-hub/releases/tag/v1.0.0
