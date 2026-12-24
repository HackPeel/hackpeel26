export default function Photo({ photo, ratio }) {
  if (photo.src) return <img className="photo" src={photo.src} alt={photo.alt} style={{ aspectRatio: ratio }} loading="lazy" />
  return (
    <div className="photo photo-empty" style={{ aspectRatio: ratio }}>
      <p><strong>Photo needed</strong>{photo.brief}</p>
    </div>
  )
}
