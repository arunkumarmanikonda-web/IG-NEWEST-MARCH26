import Link from 'next/link';
import Image from 'next/image';
import {editorialLeads} from '../../lib/perspective-editions.mjs';
export default function EditorialLeads(){
  return <div className="ig-editors">
    <span className="ig-kicker">Editorial leadership</span>
    <div>{editorialLeads.map(person=><Link key={person.slug} href={'/leadership/'+person.slug}>
      <Image src={person.image} alt="" width={40} height={40}/><span>{person.name}</span>
    </Link>)}</div>
  </div>;
}
