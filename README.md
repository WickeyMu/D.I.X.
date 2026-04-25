This is a [Next.js](https://nextjs.org) project for an Identity Vault + delegated AI intent flow demo.

## Getting Started

First, run the development server:

```bash
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

## API Docs

Detailed docs live in the app at `/docs`, including request and response examples.

### `POST /api/identity-vault/issue`

Issues a signed credential with fields:

- `name`
- `address`
- `birthday` (used to compute `age`)
- `gender`

Returns:

- `credentialData` with `payloadHash`
- `governmentSignature`
- `governmentAddress`

### `POST /api/cyberpizza/authenticate`

Verifies:

- user `intentSignature` against `userAddress`
- government signature over `credentialData`
- policy gate `credentialData.age >= 18`

Returns success with dispatch message when all checks pass.

### Compatibility

`POST /api/gov/issue` remains as a compatibility alias for `POST /api/identity-vault/issue`.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
