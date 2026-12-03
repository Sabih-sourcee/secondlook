# SecondLook

SecondLook is a defensive review for a vibe coder's own project. You pick a folder, the Finder flags possible weaknesses, and the Checker agrees or rejects each one before a patch is written. The interface is a mock: file names can be read in the browser, and the findings, debate, and patches are bundled sample data. Nothing is uploaded and no secrets are required.

## Run

```bash
npm install
npm run dev
```

Open http://localhost:3000. Choose a project folder, or press **Try demo project**. A production build is `npm run build` and `npm start`.
