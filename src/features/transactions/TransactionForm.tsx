import { useMutation, useQuery } from 'convex/react'
import { useEffect, useId, useState } from 'react'
import { Trash2 } from 'lucide-react'
import { api } from '@convex/_generated/api'
import { useApp } from '~/lib/app'
import { errorMessage } from '~/components/states'
import { common, useT } from '~/i18n'
import { MoneyField } from '~/components/finance'
import {
  Button,
  ConfirmMorph,
  DateField,
  Dialog,
  Field,
  Notice,
  Select,
  Tabs,
  Textarea,
} from '~/components/ui'
import { messages } from './messages'
import type { Id } from '@convex/_generated/dataModel'

type TxType = 'income' | 'expense' | 'transfer'

export type TxInitial = {
  _id?: Id<'transactions'>
  type: TxType
  amount?: number
  date?: string
  accountId?: Id<'accounts'>
  toAccountId?: Id<'accounts'>
  categoryId?: Id<'categories'>
  note?: string
}

/**
 * Add/edit form. Works for the global dialog and for onboarding. `currency`
 * and `today` are passed explicitly so it also works before AppProvider.
 */
export function TransactionForm({
  initial,
  currency,
  today,
  onDone,
  onDeleted,
  submitLabel,
}: {
  initial: TxInitial
  currency: string
  today: string
  onDone: (id: Id<'transactions'>) => void
  onDeleted?: () => void
  submitLabel?: string
}) {
  const uid = useId()
  const t = useT(messages).form
  const w = useT(common)
  const accounts = useQuery(api.accounts.list, {})
  const categories = useQuery(api.categories.list, {})
  const create = useMutation(api.transactions.create)
  const update = useMutation(api.transactions.update)
  const remove = useMutation(api.transactions.remove)

  const [type, setType] = useState<TxType>(initial.type)
  const [amount, setAmount] = useState<number | null>(initial.amount ?? null)
  const [date, setDate] = useState(initial.date ?? today)
  const [accountId, setAccountId] = useState<string>(initial.accountId ?? '')
  const [toAccountId, setToAccountId] = useState<string>(
    initial.toAccountId ?? '',
  )
  const [categoryId, setCategoryId] = useState<string>(initial.categoryId ?? '')
  const [note, setNote] = useState(initial.note ?? '')
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [serverError, setServerError] = useState<string | null>(null)
  const [pending, setPending] = useState(false)

  const activeAccounts =
    accounts?.accounts.filter(
      (a) => !a.archived || a._id === accountId || a._id === toAccountId,
    ) ?? []
  useEffect(() => {
    if (!accountId && activeAccounts.length) setAccountId(activeAccounts[0]._id)
  }, [accountId, activeAccounts])

  const cats = (categories ?? []).filter(
    (c) => c.kind === (type === 'income' ? 'income' : 'expense'),
  )
  useEffect(() => {
    if (categoryId && !cats.some((c) => c._id === categoryId)) setCategoryId('')
  }, [type])

  const submit = async () => {
    const e: Record<string, string> = {}
    if (amount === null || amount <= 0) e.amount = t.errAmount
    if (!date) e.date = t.errDate
    if (!accountId) e.account = t.errAccount
    if (type === 'transfer') {
      if (!toAccountId) e.toAccount = t.errToAccount
      else if (toAccountId === accountId) e.toAccount = t.errSameAccount
    }
    setErrors(e)
    if (Object.keys(e).length) return
    const input = {
      type,
      amount: amount!,
      date,
      accountId: accountId as Id<'accounts'>,
      toAccountId:
        type === 'transfer' ? (toAccountId as Id<'accounts'>) : undefined,
      categoryId:
        type !== 'transfer' && categoryId
          ? (categoryId as Id<'categories'>)
          : undefined,
      note: note.trim() || undefined,
    }
    setPending(true)
    setServerError(null)
    try {
      const id = initial._id
        ? await update({ id: initial._id, input })
        : await create({ input })
      onDone(id)
    } catch (err) {
      setServerError(errorMessage(err))
    } finally {
      setPending(false)
    }
  }

  if (accounts === undefined || categories === undefined) {
    return (
      <div className="h-64 animate-pulse rounded-2xl bg-mist" aria-hidden />
    )
  }

  return (
    <form
      noValidate
      className="flex flex-col gap-5"
      onSubmit={(e) => {
        e.preventDefault()
        void submit()
      }}
    >
      <Tabs
        label={t.typeLabel}
        value={type}
        onChange={setType}
        options={(['expense', 'income', 'transfer'] as const).map((k) => ({
          value: k,
          label: w[k],
        }))}
      />
      <MoneyField
        size="lg"
        id={`${uid}-amount`}
        label={t.amount[type]}
        value={amount}
        onChange={setAmount}
        currency={currency}
        error={errors.amount}
      />
      <div className="grid grid-cols-1 gap-x-4 gap-y-2 sm:grid-cols-2">
        <div>
          <DateField
            id={`${uid}-date`}
            label={t.date}
            value={date || null}
            onChange={(iso) => setDate(iso ?? '')}
          />
          {errors.date ? (
            <p role="alert" className="mt-1.5 text-[13px] text-danger">
              {errors.date}
            </p>
          ) : null}
        </div>
        <Field
          label={type === 'transfer' ? t.fromAccount : t.account}
          htmlFor={`${uid}-account`}
          error={errors.account}
        >
          <Select
            id={`${uid}-account`}
            value={accountId}
            onChange={(e) => setAccountId(e.target.value)}
          >
            {activeAccounts.map((a) => (
              <option key={a._id} value={a._id}>
                {a.name}
              </option>
            ))}
          </Select>
        </Field>
        <div className="sm:col-span-2">
          {type === 'transfer' ? (
            <Field
              label={t.toAccount}
              htmlFor={`${uid}-to`}
              error={errors.toAccount}
            >
              <Select
                id={`${uid}-to`}
                value={toAccountId}
                onChange={(e) => setToAccountId(e.target.value)}
              >
                <option value="">{t.pickAccount}</option>
                {activeAccounts
                  .filter((a) => a._id !== accountId)
                  .map((a) => (
                    <option key={a._id} value={a._id}>
                      {a.name}
                    </option>
                  ))}
              </Select>
            </Field>
          ) : (
            <Field label={t.category} htmlFor={`${uid}-cat`}>
              <Select
                id={`${uid}-cat`}
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
              >
                <option value="">{w.noCategory}</option>
                {cats.map((c) => (
                  <option key={c._id} value={c._id}>
                    {c.name}
                  </option>
                ))}
              </Select>
            </Field>
          )}
        </div>
      </div>
      <Field label={t.note} hint={t.noteHint} htmlFor={`${uid}-note`}>
        <Textarea
          id={`${uid}-note`}
          rows={2}
          value={note}
          maxLength={200}
          placeholder={t.notePlaceholder[type]}
          onChange={(e) => setNote(e.target.value)}
        />
      </Field>
      {type === 'transfer' ? (
        <Notice tone="info" title={t.transferTitle}>
          {t.transferBody}
        </Notice>
      ) : null}
      {serverError ? (
        <div role="alert">
          <Notice tone="danger" title={t.saveFailed}>
            {serverError}
          </Notice>
        </div>
      ) : null}
      <div className="flex flex-col-reverse gap-3 pt-1 sm:flex-row sm:items-center sm:justify-between">
        {initial._id && onDeleted ? (
          <ConfirmMorph
            label={w.delete}
            icon={<Trash2 className="size-4" aria-hidden />}
            prompt={t.deletePrompt}
            confirmLabel={w.delete}
            onConfirm={async () => {
              try {
                await remove({ id: initial._id! })
                onDeleted()
              } catch (err) {
                setServerError(errorMessage(err))
                throw err
              }
            }}
          />
        ) : (
          <span className="hidden sm:block" />
        )}
        <Button
          type="submit"
          variant="primary"
          size="lg"
          loading={pending}
          className="w-full sm:w-auto"
        >
          {submitLabel ?? (initial._id ? w.saveChanges : t.saveType[type])}
        </Button>
      </div>
    </form>
  )
}

/** Global add/edit dialog, opened from anywhere via useApp().openTransaction. */
export function TransactionDialog() {
  const { txDialog, closeTransaction, profile, today, toast } = useApp()
  const t = useT(messages).dialog
  const existing = useQuery(
    api.transactions.forEdit,
    txDialog.open && txDialog.id ? { id: txDialog.id } : 'skip',
  )
  const editing = Boolean(txDialog.id)
  const ready = !editing || existing !== undefined
  return (
    <Dialog
      open={txDialog.open}
      onClose={closeTransaction}
      title={editing ? t.editTitle : t.newTitle}
      description={editing ? undefined : t.description}
    >
      {!ready ? (
        <div className="h-64 animate-pulse rounded-2xl bg-mist" aria-hidden />
      ) : editing && existing === null ? (
        <p className="text-sm text-muted">{t.missing}</p>
      ) : (
        <TransactionForm
          key={txDialog.id ?? 'new'}
          initial={
            existing ? { ...existing } : { type: txDialog.type ?? 'expense' }
          }
          currency={profile.currency}
          today={today}
          onDone={() => {
            toast(editing ? t.updated : t.saved)
            closeTransaction()
          }}
          onDeleted={() => {
            toast(t.deleted)
            closeTransaction()
          }}
        />
      )}
    </Dialog>
  )
}
