import { useFormContext, useWatch } from 'react-hook-form'
import type { Palette } from '../constants'
import { FONT_PAIRS, palettesFor, TEMPLATES } from '../constants'
import { bestTextOn, contrastWarnings, HEX_COLOR } from '../contrast'
import forms from '../../styles/forms.module.css'
import { Field } from './Field'
import type { ClientFormValues } from './formModel'
import styles from './ClientForm.module.css'

type ColorName = 'theme.primary' | 'theme.secondary' | 'theme.accent'

function ColorField({ name, label, optional }: { name: ColorName; label: string; optional?: boolean }) {
  const { register, setValue, control } = useFormContext<ClientFormValues>()
  const value = useWatch({ control, name })
  const id = name.replace('.', '-')
  const valid = HEX_COLOR.test(value)

  return (
    <Field name={name} label={label} htmlFor={id}>
      <div className={styles.colorField}>
        <input
          type="color"
          aria-label={`${label} (seletor)`}
          value={valid ? value.toLowerCase() : '#ffffff'}
          onChange={(e) => setValue(name, e.target.value, { shouldDirty: true, shouldValidate: true })}
        />
        <input
          id={id}
          className={forms.input}
          placeholder={optional ? 'opcional' : '#rrggbb'}
          spellCheck={false}
          {...register(name)}
        />
        {optional && value && (
          <button
            type="button"
            className={forms.linkButton}
            onClick={() => setValue(name, '', { shouldDirty: true, shouldValidate: true })}
          >
            limpar
          </button>
        )}
      </div>
    </Field>
  )
}

/** Botão na cor, com o texto que a vitrine usaria sobre ela e a razão de contraste. */
function Swatch({ color, label }: { color: string; label: string }) {
  if (!HEX_COLOR.test(color)) return null
  const text = bestTextOn(color)
  return (
    <span className={styles.previewButton} style={{ background: color, color: text.color }}>
      {label} <span className={styles.ratio}>{text.ratio.toFixed(1)}:1</span>
    </span>
  )
}

export function ThemeEditor() {
  const { register, setValue, control } = useFormContext<ClientFormValues>()
  const [theme, category, businessName] = useWatch({ control, name: ['theme', 'category', 'businessName'] })

  const warnings = contrastWarnings(theme)
  const dark = theme.mode === 'dark'
  const page = dark ? { background: '#111317', color: '#f3f4f6' } : { background: '#ffffff', color: '#111111' }
  const fonts = FONT_PAIRS.find((f) => f.code === theme.fontPair)

  const applyPalette = (palette: Palette) => {
    const options = { shouldDirty: true, shouldValidate: true }
    setValue('theme.primary', palette.primary, options)
    setValue('theme.secondary', palette.secondary, options)
    setValue('theme.accent', palette.accent, options)
  }

  return (
    <div className={forms.form}>
      <div>
        <span className={forms.label}>Paletas sugeridas{category ? ` para “${category}”` : ''}</span>
        <div className={styles.palettes}>
          {palettesFor(category).map((palette) => (
            <button key={palette.name} type="button" className={styles.palette} onClick={() => applyPalette(palette)}>
              <span className={styles.swatches} aria-hidden="true">
                {[palette.primary, palette.secondary, palette.accent].map((c) => (
                  <span key={c} className={styles.swatch} style={{ background: c }} />
                ))}
              </span>
              {palette.name}
            </button>
          ))}
        </div>
      </div>

      <div className={styles.grid}>
        <ColorField name="theme.primary" label="Cor primária *" />
        <ColorField name="theme.secondary" label="Cor secundária" optional />
        <ColorField name="theme.accent" label="Cor de destaque" optional />
      </div>

      <div className={styles.grid}>
        <Field name="theme.mode" label="Modo" htmlFor="theme-mode">
          <select id="theme-mode" className={forms.input} {...register('theme.mode')}>
            <option value="light">Claro</option>
            <option value="dark">Escuro</option>
          </select>
        </Field>
        <Field name="theme.fontPair" label="Fontes" htmlFor="theme-fontPair">
          <select id="theme-fontPair" className={forms.input} {...register('theme.fontPair')}>
            {FONT_PAIRS.map((f) => (
              <option key={f.code} value={f.code}>
                {f.label} — {f.heading} / {f.body}
              </option>
            ))}
          </select>
        </Field>
        <Field
          name="preferredTemplate"
          label="Modelo preferido"
          hint="É a vitrine sugerida no primeiro contato. Qual delas vira vídeo você escolhe na aba Vitrines."
        >
          <select id="preferredTemplate" className={forms.input} {...register('preferredTemplate')}>
            <option value="">Sem preferência</option>
            {TEMPLATES.map((t) => (
              <option key={t.code} value={t.code}>
                {t.label} — {t.hint}
              </option>
            ))}
          </select>
        </Field>
      </div>

      <div className={styles.preview} style={page} aria-label="Prévia das cores">
        <p className={styles.previewTitle} style={{ color: HEX_COLOR.test(theme.primary) && !dark ? theme.primary : page.color }}>
          {businessName || 'Seu negócio'}
        </p>
        <span className={styles.previewNote}>
          Fontes: {fonts?.heading} (títulos) e {fonts?.body} (texto) — aplicadas na vitrine.
        </span>
        <div className={styles.previewButtons}>
          <Swatch color={theme.primary} label="Primária" />
          <Swatch color={theme.secondary} label="Secundária" />
          <Swatch color={theme.accent} label="Destaque" />
        </div>
      </div>

      {warnings.map((warning) => (
        <p key={warning} className={forms.warning} role="status">
          {warning}
        </p>
      ))}
    </div>
  )
}
