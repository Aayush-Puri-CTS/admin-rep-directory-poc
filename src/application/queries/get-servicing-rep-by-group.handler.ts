import { IPartyRelationshipRepository } from '../../domain/ports/party-relationship-repository.port';
import { PartyRelationshipType } from '../../domain/value-objects/party-relationship-type';

export interface GetServicingRepByGroupQuery {
  groupId: string;
}

export interface ServicingRepView {
  repId: string;
  relationshipType: PartyRelationshipType;
  startDate: Date;
  endDate: Date | null;
}

export class GetServicingRepByGroupHandler {
  constructor(private readonly partyRelationshipRepository: IPartyRelationshipRepository) {}

  async execute(query: GetServicingRepByGroupQuery): Promise<ServicingRepView | null> {
    const relationship = await this.partyRelationshipRepository.findServicingRepByGroupId(
      query.groupId,
    );
    if (relationship === null) {
      return null;
    }
    return {
      repId: relationship.repId.value,
      relationshipType: relationship.relationshipType,
      startDate: relationship.startDate,
      endDate: relationship.endDate,
    };
  }
}
