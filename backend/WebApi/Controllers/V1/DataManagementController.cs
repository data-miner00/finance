using Core.Repositories;
using Microsoft.AspNetCore.Mvc;

namespace WebApi.Controllers.V1
{
    [ApiController]
    [Route("api/v1/[controller]")]
    public class DataManagementController : ControllerBase
    {
        private readonly DataManagementRepository repository;

        public DataManagementController(DataManagementRepository repository)
        {
            this.repository = repository;
        }

        [HttpDelete]
        public async Task<ActionResult> PurgeAllData()
        {
            await this.repository.DataResetAsync(this.HttpContext.RequestAborted);
            return this.NoContent();
        }
    }
}
