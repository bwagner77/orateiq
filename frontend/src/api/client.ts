export function createApi(baseURL: string) {
  return {
    async get(path: string) {
      const res = await fetch(`${baseURL}${path}`);
      if (!res.ok) throw new Error(`GET ${path} failed`);
      return res.json();
    },
    async post(path: string, body?: any) {
      const res = await fetch(`${baseURL}${path}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: body ? JSON.stringify(body) : undefined,
      });
      if (!res.ok) throw new Error(`POST ${path} failed`);
      return res.json();
    },
  };
}
