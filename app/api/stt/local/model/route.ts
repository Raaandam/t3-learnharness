/** POST starts the explicit model download; DELETE cancels or removes it. */
import { localModelRequest } from "@/src/server";

export const dynamic = "force-dynamic";

export function POST(request: Request) {
	return localModelRequest(request);
}

export function DELETE(request: Request) {
	return localModelRequest(request);
}
