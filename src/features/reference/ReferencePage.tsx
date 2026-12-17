import { Link, getRouteApi } from '@tanstack/react-router'
import { useQuery } from 'convex/react'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { ArrowLeft } from 'lucide-react'
import { api } from '@convex/_generated/api'
import { SkeletonRows } from '~/components/states'
import { Badge, Card } from '~/components/ui'
import { useT } from '~/i18n'
import { messages } from './messages'

const route = getRouteApi('/_app/referencia/$slug')

export function ReferencePage() {
  const { slug } = route.useParams()
  const doc = useQuery(api.reference.get, { slug })
  const t = useT(messages)
  return (
    <div className="mx-auto max-w-2xl">
      <Link
        to="/notas"
        className="mb-4 inline-flex items-center gap-1 text-sm font-semibold text-brand underline"
      >
        <ArrowLeft className="size-4" aria-hidden /> {t.back}
      </Link>
      {doc === undefined ? (
        <SkeletonRows rows={4} />
      ) : doc === null ? (
        <Card>
          <p className="font-semibold">{t.notFound}</p>
        </Card>
      ) : (
        <Card as="article">
          <Badge>{t.badge}</Badge>
          <h1 className="display mt-2 text-3xl font-semibold">{doc.title}</h1>
          <div className="prose-chat mt-4">
            <ReactMarkdown remarkPlugins={[remarkGfm]}>
              {doc.body}
            </ReactMarkdown>
          </div>
          <p className="mt-6 text-xs text-muted">{t.disclaimer}</p>
        </Card>
      )}
    </div>
  )
}
