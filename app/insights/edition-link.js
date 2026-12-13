export default function EditionLink({item}){
  const href='/insights/'+item.slug+'/edition.pdf';
  return <a href={href} className="ig-edition-link" download={'India-Gully-'+item.slug+'.pdf'} aria-label={'Download PDF · '+item.title}>
    <svg width="17" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="1.45" aria-hidden="true">
      <path d="M9 1v11M4.5 7.5 9 12l4.5-4.5M2 12v4h14v-4"/></svg>
    Download PDF
  </a>;
}
