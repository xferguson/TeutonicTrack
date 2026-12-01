export function Placeholder({ title }: { title: string }) {
  return (
    <section aria-label={title}>
      <h2>{title}</h2>
      <p class="muted">Coming soon.</p>
    </section>
  );
}
