import { Download, ImageUp, MapPin } from 'lucide-react'
import { useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ExtLink, JsonTree } from '@/client/tools/components'
import { Button, ErrorBox, KV, Section } from '@/client/ui'
import { formatBytes } from '@/shared/hash'

type Meta = Record<string, unknown>

/** Reads EXIF/XMP/IPTC locally with exifr – the image never leaves the device. */
export default function ExifWindow() {
  const { t, i18n } = useTranslation()
  const [file, setFile] = useState<File | null>(null)
  const [meta, setMeta] = useState<Meta | null>(null)
  const [error, setError] = useState<string | null>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  const onFile = async (f: File) => {
    setFile(f)
    setMeta(null)
    setError(null)
    try {
      const exifr = (await import('exifr')).default
      const m = (await exifr.parse(f, {
        tiff: true,
        exif: true,
        gps: true,
        xmp: true,
        iptc: true,
        icc: false,
        mergeOutput: true,
      })) as Meta | undefined
      setMeta(m ?? {})
    } catch (e) {
      setError((e as Error).message)
    }
  }

  /** Re-encodes the pixels via canvas → a copy without any metadata. */
  const stripped = async () => {
    if (!file) return
    const bmp = await createImageBitmap(file)
    const canvas = document.createElement('canvas')
    canvas.width = bmp.width
    canvas.height = bmp.height
    canvas.getContext('2d')!.drawImage(bmp, 0, 0)
    const type = file.type === 'image/png' ? 'image/png' : 'image/jpeg'
    canvas.toBlob(
      (b) => {
        if (!b) return
        const a = document.createElement('a')
        a.href = URL.createObjectURL(b)
        a.download = file.name.replace(
          /(\.\w+)?$/,
          `-clean${type === 'image/png' ? '.png' : '.jpg'}`,
        )
        a.click()
        setTimeout(() => URL.revokeObjectURL(a.href), 1000)
      },
      type,
      0.92,
    )
  }

  const lat = typeof meta?.latitude === 'number' ? meta.latitude : null
  const lon = typeof meta?.longitude === 'number' ? meta.longitude : null
  const fmt = (v: unknown) =>
    v instanceof Date ? v.toLocaleString(i18n.language) : v == null ? '–' : String(v)

  return (
    <div
      className="flex flex-col gap-4 p-4"
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => {
        e.preventDefault()
        const f = e.dataTransfer.files[0]
        if (f) void onFile(f)
      }}
    >
      <div className="flex flex-wrap items-center gap-2 rounded-control border border-dashed border-line-strong p-4 text-[13px] text-fg-2">
        <Button variant="primary" onClick={() => inputRef.current?.click()}>
          <ImageUp className="size-4" /> {t('apps.exif.choose')}
        </Button>
        {t('apps.exif.local')}
        <input
          ref={inputRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(e) => e.target.files?.[0] && void onFile(e.target.files[0])}
        />
      </div>
      {error && <ErrorBox>{error}</ErrorBox>}
      {file && meta && (
        <>
          <Section
            title={t('apps.exif.summary')}
            actions={
              <Button size="sm" onClick={() => void stripped()}>
                <Download className="size-3.5" /> {t('apps.exif.strip')}
              </Button>
            }
          >
            <KV
              rows={[
                [t('apps.exif.file'), `${file.name} · ${formatBytes(file.size, i18n.language)}`],
                [
                  t('apps.exif.camera'),
                  [meta.Make, meta.Model].filter(Boolean).map(String).join(' ') || '–',
                ],
                [t('apps.exif.taken'), fmt(meta.DateTimeOriginal ?? meta.CreateDate)],
                [t('apps.exif.software'), fmt(meta.Software)],
                [t('apps.exif.author'), fmt(meta.Artist ?? meta.creator ?? meta.Copyright)],
                [
                  'GPS',
                  lat != null && lon != null
                    ? `${lat.toFixed(6)}, ${lon.toFixed(6)}`
                    : t('apps.exif.noGps'),
                ],
              ]}
            />
            {lat != null && lon != null && (
              <div className="flex flex-wrap items-center gap-3 text-[13px]">
                <MapPin className="size-4 text-warning" />
                <ExtLink
                  href={`https://www.openstreetmap.org/?mlat=${lat}&mlon=${lon}#map=16/${lat}/${lon}`}
                >
                  OpenStreetMap
                </ExtLink>
                <ExtLink href={`https://www.google.com/maps?q=${lat},${lon}`}>Google Maps</ExtLink>
              </div>
            )}
          </Section>
          <Section title={t('apps.exif.all', { count: Object.keys(meta).length })}>
            {Object.keys(meta).length ? (
              <JsonTree
                data={Object.fromEntries(
                  Object.entries(meta).map(([k, v]) => [
                    k,
                    v instanceof Date
                      ? v.toISOString()
                      : v instanceof Uint8Array
                        ? `<${v.length} bytes>`
                        : v,
                  ]),
                )}
              />
            ) : (
              <p className="text-[13px] text-fg-3">{t('apps.exif.none')}</p>
            )}
          </Section>
        </>
      )}
    </div>
  )
}
