interface Props {
  title: string
  subtitle?: string
  level?: 1 | 2
  id?: string
}

/**
 * Título de un paso del wizard. Recibe el foco al cambiar de paso
 * (ver App) para que los lectores de pantalla anuncien el paso nuevo.
 */
export function StepHeading({ title, subtitle, level = 2, id = 'step-title' }: Props) {
  const Tag = level === 1 ? 'h1' : 'h2'
  return (
    <>
      <Tag
        id={id}
        tabIndex={-1}
        data-step-heading
        className="text-3xl sm:text-4xl font-bold text-white mb-2 tracking-tight leading-tight outline-none"
      >
        {title}
      </Tag>
      {subtitle && <p className="text-[#999] text-sm mb-8 font-light">{subtitle}</p>}
    </>
  )
}
