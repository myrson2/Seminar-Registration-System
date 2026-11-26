import { useParams } from 'react-router';

export default function PublicEventPlaceholder() {
  const { slug } = useParams<{ slug: string }>();
  return (
    <div>
      <h1>Event: {slug}</h1>
      <p>Registration will be available soon.</p>
    </div>
  );
}
