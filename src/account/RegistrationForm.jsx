import { links } from '../content.js'
import { Problem, useAction } from './Account.jsx'
import { call } from './api.js'

function Field({ label, hint, children }) {
  return (
    <label className="field">
      <span>{label}</span>
      {children}
      {hint && <small>{hint}</small>}
    </label>
  )
}

function Choices({ legend, name, options, value }) {
  return (
    <fieldset className="choices">
      <legend>{legend}</legend>
      <div>
        {options.map(([id, label]) => (
          <label key={id}>
            <input type="radio" name={name} value={id} required defaultChecked={String(value) === id} />
            <span>{label}</span>
          </label>
        ))}
      </div>
    </fieldset>
  )
}

// Used to register, and later to edit. `saved` holds the current details when editing.
export default function RegistrationForm({ email, saved, onSaved, onCancel }) {
  const save = useAction(async (details) => onSaved(await call('save_registration', { details })))
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        save.run(Object.fromEntries(new FormData(e.target)))
      }}
    >
      <p className="hint">Registering as {email}</p>
      <Field label="Full name">
        <input name="name" required maxLength={80} autoComplete="name" defaultValue={saved?.name} />
      </Field>
      <Field label="School">
        <input name="school" required maxLength={120} autoComplete="organization" defaultValue={saved?.school} />
      </Field>
      <Choices legend="Grade" name="grade" value={saved?.grade} options={['9', '10', '11', '12'].map((g) => [g, g])} />
      <Choices
        legend="Hackathons you’ve been to" name="experience" value={saved?.experience}
        options={[['first', 'None yet'], ['some', '1 or 2'], ['many', '3 or more']]}
      />
      <Choices legend="Shirt size" name="shirt" value={saved?.shirt} options={['XS', 'S', 'M', 'L', 'XL', 'XXL'].map((s) => [s, s])} />
      <Field label="Dietary needs and allergies (optional)">
        <textarea name="dietary" rows={2} maxLength={300} defaultValue={saved?.dietary} />
      </Field>
      <fieldset className="group">
        <legend>Emergency contact</legend>
        <p className="hint">A parent or guardian we can call on the day.</p>
        <Field label="Their name">
          <input name="contact_name" required maxLength={80} autoComplete="off" defaultValue={saved?.contact_name} />
        </Field>
        <Field label="Their phone number">
          <input
            name="contact_phone" type="tel" required maxLength={30} autoComplete="off" placeholder="905-555-0123"
            pattern="(\D*\d){10,}\D*" title="A phone number with its area code" defaultValue={saved?.contact_phone}
          />
        </Field>
      </fieldset>
      {!saved && (
        <label className="check">
          <input type="checkbox" name="agreed" value="true" required />
          <span>
            I agree to the <a href={links.conduct} target="_blank" rel="noreferrer">code of conduct</a> and
            have read the <a href={links.privacy} target="_blank" rel="noreferrer">privacy policy</a>.
          </span>
        </label>
      )}
      {save.error && <Problem>{save.error}</Problem>}
      <div className="actions">
        <button className="button" disabled={save.busy}>{save.busy ? 'Saving…' : saved ? 'Save changes' : 'Register'}</button>
        {onCancel && <button type="button" className="button quiet" onClick={onCancel}>Discard changes</button>}
      </div>
    </form>
  )
}
