export type Db = {
  query: (sql: string) => Promise<unknown[]>;
};

export function createDb(): Db {
  return {
    async query(_sql: string) {
      return [];
    },
  };
}
