import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import ListingList, { type ListingData } from "../components/ListingList";
import { apiFetch } from "../utils/api";

export default function ManageListingsPage() {
  const [status, setStatus] = useState<"active" | "sold">("active");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [listings, setListings] = useState<ListingData[]>([]);
  const [hasNext, setHasNext] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [deleting, setDeleting] = useState(false);
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    let current = true;
    const params = new URLSearchParams({ mine: "true", status, search, page: String(page) });
    void apiFetch<ListingData[]>(`api/listings?${params}`)
      .then(async (result) => {
        if (!current) return;
        if (!result.ok) throw new Error(result.error);
        setListings(result.data);
        setHasNext(result.data.length === 24);
      })
      .catch((cause: unknown) => {
        if (current) {
          setListings([]);
          setHasNext(false);
          setError(cause instanceof Error ? cause.message : "Could not load your listings.");
        }
      })
      .finally(() => { if (current) setLoading(false); });
    return () => { current = false; };
  }, [status, search, page, revision]);

  function loadPage(nextPage: number) {
    setLoading(true);
    setError("");
    setPage(nextPage);
  }

  async function deleteListing(listing: ListingData) {
    if (!listing._id || deleting || !window.confirm(`Permanently delete “${listing.title || "this listing"}”?`)) return;
    setDeleting(true);
    setError("");
    try {
      const result = await apiFetch(`api/listings/${listing._id}`, { method: "DELETE" });
      if (!result.ok) throw new Error(result.error);
      loadPage(listings.length === 1 ? Math.max(1, page - 1) : page);
      setRevision((value) => value + 1);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not delete this listing.");
    } finally {
      setDeleting(false);
    }
  }

  return (
    <section>
      <div className="d-flex flex-wrap justify-content-between align-items-center gap-3 mb-3">
        <h2 className="h4 fw-bold mb-0">Listings</h2>
        <Link to="/listings/new" className="btn btn-primary">Create Listing</Link>
      </div>
      <label className="form-label" htmlFor="inventory-search">Search your listings</label>
      <input id="inventory-search" type="search" className="form-control mb-3"
        maxLength={100} value={search} disabled={deleting}
        onChange={(event) => { if (event.target.value !== search) { setSearch(event.target.value); loadPage(1); } }}
      />
      <div className="nav nav-pills-dark gap-2 mb-3" role="group" aria-label="Listing status">
        <button className={`nav-link ${status === "active" ? "active" : ""}`} type="button"
          aria-pressed={status === "active"} disabled={deleting}
          onClick={() => { if (status !== "active") { setStatus("active"); loadPage(1); } }}>
          Active Listings
        </button>
        <button className={`nav-link ${status === "sold" ? "active" : ""}`} type="button"
          aria-pressed={status === "sold"} disabled={deleting}
          onClick={() => { if (status !== "sold") { setStatus("sold"); loadPage(1); } }}>
          Past Listings
        </button>
      </div>
      {error && <div role="alert" className="alert-custom-error mb-3">{error}</div>}
      {loading ? <p role="status">Loading your listings…</p> : (
        <>
          <ListingList listings={listings} deleting={deleting}
            deleteListing={status === "active" ? (item) => void deleteListing(item) : undefined} />
          {(page > 1 || hasNext) && (
            <nav className="d-flex gap-2 align-items-center mt-3" aria-label="Inventory pages">
              <button className="btn btn-outline-brand btn-sm" type="button" disabled={page === 1 || deleting}
                onClick={() => loadPage(page - 1)}>Previous</button>
              <span>Page {page}</span>
              <button className="btn btn-outline-brand btn-sm" type="button" disabled={!hasNext || deleting}
                onClick={() => loadPage(page + 1)}>Next</button>
            </nav>
          )}
        </>
      )}
    </section>
  );
}
