import { PartyRelationship } from '../../domain/entities/party-relationship.entity';
import { IPartyRelationshipRepository } from '../../domain/ports/party-relationship-repository.port';
import { PartyRelationshipType } from '../../domain/value-objects/party-relationship-type';
import { RepId } from '../../domain/value-objects/rep-id.vo';
import { GetServicingRepByGroupHandler } from './get-servicing-rep-by-group.handler';

function makeRelationship(repId: string, endDate: Date | null = null): PartyRelationship {
  return PartyRelationship.reconstitute({
    id: 'rel-1',
    repId: RepId.of(repId),
    groupId: 'group-1',
    relationshipType: PartyRelationshipType.SERVICES_GROUP,
    startDate: new Date('2025-01-01'),
    endDate,
    createdAt: new Date('2025-01-01'),
    updatedAt: new Date('2025-01-01'),
  });
}

function makeRepo(relationship: PartyRelationship | null): IPartyRelationshipRepository {
  return {
    findGroupsByRepId: jest.fn<Promise<PartyRelationship[]>, [RepId]>().mockResolvedValue([]),
    findServicingRepByGroupId: jest
      .fn<Promise<PartyRelationship | null>, [string]>()
      .mockResolvedValue(relationship),
    save: jest.fn<Promise<void>, [PartyRelationship]>().mockResolvedValue(undefined),
  };
}

describe('GetServicingRepByGroupHandler', () => {
  it('returns a mapped view when a servicing rep relationship exists', async () => {
    const repo = makeRepo(makeRelationship('rep-1'));
    const result = await new GetServicingRepByGroupHandler(repo).execute({ groupId: 'group-1' });
    expect(result).toEqual({
      repId: 'rep-1',
      relationshipType: PartyRelationshipType.SERVICES_GROUP,
      startDate: new Date('2025-01-01'),
      endDate: null,
    });
  });

  it('maps relationshipType, startDate, and endDate', async () => {
    const endDate = new Date('2025-06-01');
    const repo = makeRepo(makeRelationship('rep-1', endDate));
    const result = await new GetServicingRepByGroupHandler(repo).execute({ groupId: 'group-1' });
    expect(result?.endDate).toEqual(endDate);
  });

  it('returns null when no servicing rep relationship exists', async () => {
    const repo = makeRepo(null);
    const result = await new GetServicingRepByGroupHandler(repo).execute({ groupId: 'group-missing' });
    expect(result).toBeNull();
  });

  it('queries by the correct groupId', async () => {
    const repo = makeRepo(null);
    await new GetServicingRepByGroupHandler(repo).execute({ groupId: 'group-42' });
    expect(repo.findServicingRepByGroupId).toHaveBeenCalledWith('group-42');
  });
});
