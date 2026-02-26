export type Config = {
  port: number;
  env: "dev" | "prod";
  featureFlag: boolean;
};

export const config: Config = {
  port: 3000,
  env: "dev",
  featureFlag: true,
};
