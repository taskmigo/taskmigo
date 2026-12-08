export function AccountView({ name }: { name: string }) {
  return (
    <main>
      <h1>Account</h1>
      <p>Signed in as {name}</p>
      <form action="/api/auth/logout" method="post">
        <button type="submit">Sign out</button>
      </form>
    </main>
  );
}
