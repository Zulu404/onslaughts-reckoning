import Link from "next/link";
import CharacterBadge from "@/components/wow/CharacterBadge";
import {
  getAdminPlayers,
  getMember,
  type AdminPlayer,
  type Character,
} from "@/lib/dal";
import AdminCharacterForm from "./AdminCharacterForm";
import ConfirmSubmit from "./ConfirmSubmit";
import {
  adminDeleteCharacter,
  adminSetMain,
  adminUpdateCharacter,
  removePlayer,
  setAdmin,
} from "./actions";

const ERRORS: Record<string, string> = {
  "last-admin":
    "The guild has to keep at least one admin, so that change was refused.",
  self: "You can't remove yourself. Ask another admin.",
  failed: "That didn't go through. Please try again.",
};

const linkBtn =
  "cursor-pointer text-stone-400 underline-offset-2 transition-colors hover:text-amber-200 hover:underline";
const dangerBtn =
  "cursor-pointer text-stone-600 underline-offset-2 transition-colors hover:text-red-300 hover:underline";

function characterLabel(c: Character) {
  return c.surname ? `${c.name} ${c.surname}` : c.name;
}

function CharacterLine({
  character,
  owner,
}: {
  character: Character;
  owner: string;
}) {
  return (
    <li className="flex flex-wrap items-center gap-3 border-b border-stone-800/60 py-2.5 last:border-0">
      <CharacterBadge
        name={character.name}
        surname={character.surname}
        wowClass={character.class}
        role={character.role}
      />
      {character.is_main && (
        <span className="rounded-full border border-amber-700/50 px-2 py-0.5 text-[10px] uppercase tracking-wider text-amber-200/80">
          Main
        </span>
      )}
      {character.planned && (
        <span className="rounded-full border border-stone-700 px-2 py-0.5 text-[10px] uppercase tracking-wider text-stone-400">
          Planned
        </span>
      )}
      {character.professions.length > 0 && (
        <span className="text-xs text-stone-500">
          {character.professions.join(" · ")}
        </span>
      )}

      <span className="ml-auto flex items-center gap-3 text-xs">
        <Link href={`/admin?edit=${character.id}`} className={linkBtn}>
          Edit
        </Link>
        {!character.is_main && (
          <form action={adminSetMain.bind(null, character.id)}>
            <button type="submit" className={linkBtn}>
              Make main
            </button>
          </form>
        )}
        <form action={adminDeleteCharacter.bind(null, character.id)}>
          <ConfirmSubmit
            message={`Remove ${characterLabel(character)} from ${owner}'s characters?`}
            className={dangerBtn}
          >
            Remove
          </ConfirmSubmit>
        </form>
      </span>
    </li>
  );
}

function PlayerCard({
  player,
  isMe,
  edit,
  invalid,
}: {
  player: AdminPlayer;
  isMe: boolean;
  edit?: string;
  invalid?: string;
}) {
  const owner = player.discord_username ?? "this player";
  const count = player.characters.length;

  return (
    <section id={`player-${player.id}`} className="panel p-4">
      <header className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <p className="min-w-0 truncate font-medium text-stone-200">
          {owner}
          {isMe && <span className="ml-1.5 text-xs text-stone-500">(you)</span>}
        </p>
        {player.is_officer && (
          <span className="rounded-full border border-orange-600/60 bg-orange-950/40 px-2 py-0.5 text-[10px] uppercase tracking-wider text-amber-200">
            Admin
          </span>
        )}

        <span className="ml-auto flex items-center gap-3 text-xs">
          <form action={setAdmin.bind(null, player.id, !player.is_officer)}>
            {player.is_officer ? (
              <ConfirmSubmit
                message={
                  isMe
                    ? "Step down as admin? You'll lose access to this page."
                    : `Remove admin rights from ${owner}?`
                }
                className={linkBtn}
              >
                {isMe ? "Step down" : "Remove admin"}
              </ConfirmSubmit>
            ) : (
              <ConfirmSubmit
                message={`Make ${owner} an admin? They'll be able to edit and remove anyone, including you.`}
                className={linkBtn}
              >
                Make admin
              </ConfirmSubmit>
            )}
          </form>
          {!isMe && (
            <form action={removePlayer.bind(null, player.id)}>
              <ConfirmSubmit
                message={`Remove ${owner} and all ${count} of their characters from the roster? They can sign in and register again.`}
                className={dangerBtn}
              >
                Remove player
              </ConfirmSubmit>
            </form>
          )}
        </span>
      </header>

      {count === 0 ? (
        <p className="mt-2 text-sm text-stone-500">No characters registered.</p>
      ) : (
        <ul className="mt-2">
          {player.characters.map((c) =>
            c.id === edit ? (
              <li key={c.id}>
                <AdminCharacterForm
                  character={c}
                  action={adminUpdateCharacter.bind(null, c.id)}
                  invalid={invalid}
                />
              </li>
            ) : (
              <CharacterLine key={c.id} character={c} owner={owner} />
            ),
          )}
        </ul>
      )}
    </section>
  );
}

export default async function AdminBody({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; edit?: string; invalid?: string }>;
}) {
  const { error, edit, invalid } = await searchParams;
  const me = await getMember();

  if (!me?.is_officer) {
    return (
      <div className="panel p-6">
        <p className="text-stone-300">This page is for guild admins.</p>
        <p className="mt-4 text-sm">
          <Link
            href="/roster"
            className="text-stone-400 underline-offset-2 hover:text-amber-200 hover:underline"
          >
            Back to the roster
          </Link>
        </p>
      </div>
    );
  }

  const players = await getAdminPlayers();
  const characterCount = players.reduce((n, p) => n + p.characters.length, 0);
  const adminCount = players.filter((p) => p.is_officer).length;

  // Admins first, then everyone else in sign-up order.
  const ordered = [...players].sort(
    (a, b) => Number(b.is_officer) - Number(a.is_officer),
  );

  return (
    <>
      {error && ERRORS[error] && (
        <p className="mb-4 rounded border border-red-900/60 bg-red-950/40 px-4 py-3 text-sm text-red-200">
          {ERRORS[error]}
        </p>
      )}

      <p className="mb-5 text-sm text-stone-400">
        {players.length} players · {characterCount} characters · {adminCount}{" "}
        {adminCount === 1 ? "admin" : "admins"}
      </p>

      <div className="space-y-3">
        {ordered.map((p) => (
          <PlayerCard
            key={p.id}
            player={p}
            isMe={p.id === me.id}
            edit={edit}
            invalid={invalid}
          />
        ))}
      </div>
    </>
  );
}
