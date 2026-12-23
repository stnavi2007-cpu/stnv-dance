# 百万石クエスト サーバー（Cloudflare Workers + Durable Object/SQLite）
- GitHub の main に push すると Cloudflare が自動で配備する（Workers Builds・Root directory = hmq-server）。
- データは1つの Durable Object（HmqDB）の SQLite に入る。
