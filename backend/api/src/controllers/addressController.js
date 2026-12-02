import { requireDatabase } from '../database/pool.js';

export async function listAddresses(request, response, next) {
  try {
    const { rows } = await requireDatabase().query(
      `SELECT id_endereco, nome_destinatario, cep, rua, numero, complemento,
              bairro, cidade, estado, pais, principal
       FROM enderecos WHERE id_usuario = $1 ORDER BY principal DESC, id_endereco DESC`,
      [request.user.id_usuario],
    );
    return response.json(rows);
  } catch (error) {
    return next(error);
  }
}

export async function createAddress(request, response, next) {
  const database = requireDatabase();
  const client = await database.connect();
  try {
    const address = request.validatedBody;
    await client.query('BEGIN');
    if (address.principal) {
      await client.query('UPDATE enderecos SET principal = FALSE WHERE id_usuario = $1', [request.user.id_usuario]);
    }
    const { rows } = await client.query(
      `INSERT INTO enderecos (
         id_usuario, nome_destinatario, cep, rua, numero, complemento,
         bairro, cidade, estado, pais, principal
       ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)
       RETURNING id_endereco, nome_destinatario, cep, rua, numero, complemento,
                 bairro, cidade, estado, pais, principal`,
      [request.user.id_usuario, address.nome_destinatario, address.cep.replace('-', ''), address.rua,
        address.numero || null, address.complemento || null, address.bairro || null,
        address.cidade, address.estado, address.pais, address.principal],
    );
    await client.query('COMMIT');
    return response.status(201).json(rows[0]);
  } catch (error) {
    await client.query('ROLLBACK');
    return next(error);
  } finally {
    client.release();
  }
}

export async function updateAddress(request, response, next) {
  const database = requireDatabase();
  const client = await database.connect();
  try {
    const addressId = Number(request.params.addressId);
    const address = request.validatedBody;
    await client.query('BEGIN');
    if (address.principal) {
      await client.query('UPDATE enderecos SET principal = FALSE WHERE id_usuario = $1', [request.user.id_usuario]);
    }
    const { rows } = await client.query(
      `UPDATE enderecos SET
         nome_destinatario = COALESCE($3, nome_destinatario),
         cep = COALESCE($4, cep), rua = COALESCE($5, rua), numero = COALESCE($6, numero),
         complemento = COALESCE($7, complemento), bairro = COALESCE($8, bairro),
         cidade = COALESCE($9, cidade), estado = COALESCE($10, estado),
         pais = COALESCE($11, pais), principal = COALESCE($12, principal)
       WHERE id_endereco = $1 AND id_usuario = $2
       RETURNING id_endereco, nome_destinatario, cep, rua, numero, complemento,
                 bairro, cidade, estado, pais, principal`,
      [addressId, request.user.id_usuario, address.nome_destinatario ?? null,
        address.cep ? address.cep.replace('-', '') : null, address.rua ?? null,
        address.numero ?? null, address.complemento ?? null, address.bairro ?? null,
        address.cidade ?? null, address.estado ?? null, address.pais ?? null, address.principal ?? null],
    );
    if (!rows[0]) {
      await client.query('ROLLBACK');
      return response.status(404).json({ error: 'Endereço não encontrado.' });
    }
    await client.query('COMMIT');
    return response.json(rows[0]);
  } catch (error) {
    await client.query('ROLLBACK');
    return next(error);
  } finally {
    client.release();
  }
}

export async function deleteAddress(request, response, next) {
  try {
    const { rowCount } = await requireDatabase().query(
      'DELETE FROM enderecos WHERE id_endereco = $1 AND id_usuario = $2',
      [Number(request.params.addressId), request.user.id_usuario],
    );
    if (!rowCount) return response.status(404).json({ error: 'Endereço não encontrado.' });
    return response.status(204).end();
  } catch (error) {
    return next(error);
  }
}