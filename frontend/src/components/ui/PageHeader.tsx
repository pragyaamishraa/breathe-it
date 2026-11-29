export function PageHeader({ title, intro }: { title: string; intro: string }) {
  return (
    <header>
      <h1 className="text-4xl sm:text-5xl">{title}</h1>
      <p className="mt-2 max-w-2xl text-sm leading-relaxed">{intro}</p>
    </header>
  )
}
