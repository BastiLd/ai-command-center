import {
  closestCenter,
  DndContext,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core'
import {
  rectSortingStrategy,
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
} from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { Maximize2, Pencil, Plus, RotateCcw, X } from 'lucide-react'
import { Suspense, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { cn } from '@/client/lib/cn'
import { EDITION } from '@/client/lib/edition'
import { allWidgets, getWidget, useWidgets, type PlacedWidget } from '@/client/os/widgets'
import { Button } from '@/client/ui'
import { AppErrorBoundary } from './Window'

const SPAN: Record<PlacedWidget['size'], string> = {
  '1x1': 'col-span-1 row-span-1',
  '2x1': 'col-span-2 row-span-1',
  '2x2': 'col-span-2 row-span-2',
}

/** iOS-style control-center grid. `rail` = narrow 2-column variant for the hybrid shell. */
export function ControlCenter({ rail = false }: { rail?: boolean }) {
  const { t } = useTranslation()
  const placed = useWidgets((s) => s.placed)
  const editing = useWidgets((s) => s.editing)
  const { move, setEditing, reset } = useWidgets.getState()
  const [picker, setPicker] = useState(false)
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  )
  const items = placed
    .map((w, i) => ({ ...w, key: `${w.id}-${i}` }))
    .filter((w) => getWidget(w.id)?.editions.includes(EDITION))

  const onDragEnd = (e: DragEndEvent) => {
    if (!e.over || e.active.id === e.over.id) return
    const from = placed.findIndex((_, i) => `${placed[i]!.id}-${i}` === e.active.id)
    const to = placed.findIndex((_, i) => `${placed[i]!.id}-${i}` === e.over!.id)
    if (from >= 0 && to >= 0) move(from, to)
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center gap-1">
        <h2 className="text-[11px] font-medium tracking-wide text-fg-3 uppercase">
          {t('shell.control.title')}
        </h2>
        <div className="ml-auto flex gap-1">
          {editing && (
            <>
              <Button size="sm" variant="ghost" onClick={() => setPicker((p) => !p)}>
                <Plus className="size-3.5" /> {t('shell.control.add')}
              </Button>
              <Button size="sm" variant="ghost" onClick={reset} title={t('common.reset')}>
                <RotateCcw className="size-3.5" />
              </Button>
            </>
          )}
          <Button
            size="sm"
            variant={editing ? 'primary' : 'ghost'}
            onClick={() => (setEditing(!editing), setPicker(false))}
            data-testid="widgets-edit"
          >
            <Pencil className="size-3.5" />{' '}
            {editing ? t('shell.control.done') : t('shell.control.edit')}
          </Button>
        </div>
      </div>
      {picker && (
        <div className="flex flex-wrap gap-1.5 rounded-tile border border-line-subtle bg-surface-2 p-2">
          {allWidgets()
            .filter((w) => w.editions.includes(EDITION))
            .map((w) => (
              <Button key={w.id} size="sm" onClick={() => useWidgets.getState().add(w.id)}>
                {t(w.titleKey)}
              </Button>
            ))}
        </div>
      )}
      <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
        <SortableContext items={items.map((w) => w.key)} strategy={rectSortingStrategy}>
          <div
            className={cn(
              'grid auto-rows-[88px] gap-(--shell-gap) [grid-auto-flow:dense]',
              rail ? 'grid-cols-2' : 'grid-cols-2 sm:grid-cols-4',
            )}
            data-testid="widget-grid"
          >
            {items.map((w) => (
              <Tile
                key={w.key}
                sortId={w.key}
                widget={w}
                index={placed.findIndex((_, i) => `${placed[i]!.id}-${i}` === w.key)}
                editing={editing}
              />
            ))}
          </div>
        </SortableContext>
      </DndContext>
    </div>
  )
}

function Tile({
  sortId,
  widget,
  index,
  editing,
}: {
  sortId: string
  widget: PlacedWidget
  index: number
  editing: boolean
}) {
  const { t } = useTranslation()
  const def = getWidget(widget.id)!
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: sortId,
    disabled: !editing,
  })
  const Comp = def.Component
  return (
    <div
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={cn(
        'relative overflow-hidden rounded-tile border border-line-subtle bg-surface-2 shadow-window',
        SPAN[widget.size],
        isDragging && 'z-10 opacity-80',
        editing && 'acc-wiggle cursor-grab',
      )}
      data-widget={widget.id}
      {...(editing ? { ...attributes, ...listeners } : {})}
    >
      <AppErrorBoundary
        fallback={<p className="p-3 text-xs text-danger">{t('shell.window.failed')}</p>}
      >
        <Suspense fallback={null}>
          <div className={cn('h-full', editing && 'pointer-events-none')}>
            <Comp size={widget.size} />
          </div>
        </Suspense>
      </AppErrorBoundary>
      {editing && (
        <div className="absolute top-1 right-1 flex gap-1">
          <button
            type="button"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={() => useWidgets.getState().cycleSize(index)}
            aria-label={t('shell.control.resize')}
            className="grid size-5 place-items-center rounded-full bg-surface-3 text-fg-2 shadow-popover hover:text-fg"
          >
            <Maximize2 className="size-3" />
          </button>
          <button
            type="button"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={() => useWidgets.getState().remove(index)}
            aria-label={t('common.delete')}
            className="grid size-5 place-items-center rounded-full bg-surface-3 text-fg-2 shadow-popover hover:text-danger"
          >
            <X className="size-3" />
          </button>
        </div>
      )}
    </div>
  )
}
