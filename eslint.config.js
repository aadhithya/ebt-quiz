const globals = Object.fromEntries(
  [
    "alert",
    "Blob",
    "confirm",
    "document",
    "fetch",
    "localStorage",
    "navigator",
    "prompt",
    "setTimeout",
    "caches",
    "self",
    "Request",
    "location",
    "URL",
    "window",
    "setInterval",
    "clearInterval",
  ].map((name) => [name, "readonly"]),
);

export default [
  {
    files: ["**/*.js"],
    languageOptions: { ecmaVersion: "latest", sourceType: "module", globals },
    rules: {
      "no-undef": "error",
      "no-unused-vars": "error",
      "prefer-const": "error",
      eqeqeq: "error",
    },
  },
];
