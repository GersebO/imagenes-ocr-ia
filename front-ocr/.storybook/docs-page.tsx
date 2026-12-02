import { Controls, Description, Heading, Primary, Source, Stories, Subtitle, Title, useOf } from '@storybook/addon-docs/blocks'

export function DocsPage() {
  const { preparedMeta } = useOf('meta', ['meta'])
  const componentSource = preparedMeta.parameters.componentSource as string | undefined

  return (
    <>
      <Title />
      <Subtitle />
      <Description />
      <Primary />
      <Controls />
      <Stories title="Variantes" />
      {componentSource && (
        <>
          <Heading>Código del componente</Heading>
          <Source language="tsx" code={componentSource} dark />
        </>
      )}
    </>
  )
}
