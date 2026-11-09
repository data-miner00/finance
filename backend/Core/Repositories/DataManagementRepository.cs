using Dapper;
using System;
using System.Collections.Generic;
using System.Data;
using System.Text;

namespace Core.Repositories
{
    public class DataManagementRepository
    {
        private readonly IDbConnectionFactory connectionFactory;

        public DataManagementRepository(IDbConnectionFactory connectionFactory)
        {
            this.connectionFactory = connectionFactory;
        }

        public async Task DataResetAsync(CancellationToken cancellationToken)
        {
            cancellationToken.ThrowIfCancellationRequested();

            var parameters = new DynamicParameters();
            parameters.Add("Confirm", true, DbType.Boolean);

            using var connection = this.connectionFactory.CreateConnection();
            await connection.ExecuteAsync(
                SpNames.DangerouslySeriouslyCautiouslyPurgeAllData,
                parameters,
                commandType: CommandType.StoredProcedure);
        }
    }
}
