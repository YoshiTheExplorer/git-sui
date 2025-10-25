# git-sui

> A GitHub App built with [Probot](https://github.com/probot/probot) that A GitHub App that automatically rewards merged pull requests with Sui payments based on AI-evaluation

## Setup

```sh
# Install dependencies
npm install

# Run the bot
npm start
```

## Docker

```sh
# 1. Build container
docker build -t git-sui .

# 2. Start container
docker run -e APP_ID=<app-id> -e PRIVATE_KEY=<pem-value> git-sui
```

## Contributing

If you have suggestions for how git-sui could be improved, or want to report a bug, open an issue! We'd love all and any contributions.

For more, check out the [Contributing Guide](CONTRIBUTING.md).

## License

[ISC](LICENSE) © 2025 Colin Yamada
