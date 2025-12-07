import AuctionRoom from '@/components/AuctionRoom';

export default async function RoomPage({ params }) {
    const { id } = await params;
    return <AuctionRoom roomId={id} />;
}
