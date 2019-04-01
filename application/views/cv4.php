<!DOCTYPE html>
<html>
<head>
	<title>
		
	</title>
</head>
<body>
	<div style="text-align: center;">
<p style="line-height: 1.2; margin-top: 0pt; margin-bottom: 11pt; margin-right: -0.75pt;"><strong><span style="font-size: 13.999999999999998pt; font-family: 'Playfair Display'; color: #f75d5d; background-color: transparent; font-variant: normal; text-decoration: none; vertical-align: baseline; ">
	<?php  if($summary){ echo ucfirst($summary->sm_title); } ?>
		
	</span></strong><strong><span style="font-size: 14.999999999999998pt; font-family: 'Playfair Display'; color: #cccccc; background-color: transparent; font-variant: normal; text-decoration: none; vertical-align: baseline; "><br /></span></strong><strong><span style="font-size: 13.999999999999998pt; font-family: 'Playfair Display'; color: #000000; background-color: transparent; font-variant: normal; text-decoration: none; vertical-align: baseline; ">
	<?php echo ucfirst($biodata->f_name).' '.ucfirst($biodata->l_name) ?>
		 
	</span></strong></p>
<p style="line-height: 1.38; margin-top: 0pt; margin-bottom: 0pt;"><span style="font-size: 11pt; font-family: Lato; color: #000000; background-color: transparent; font-weight: 400; font-variant: normal; text-decoration: none; vertical-align: baseline; ">
	<?php echo $contactDetails->cd_address ?>
	
</span></p>
<p style="line-height: 1.38; margin-top: 0pt; margin-bottom: 0pt;"><span style="font-size: 11pt; font-family: Lato; color: #000000; background-color: transparent; font-weight: 400; font-variant: normal; text-decoration: none; vertical-align: baseline; ">
	<?php echo ucfirst($contactDetails->cd_city).' - '.ucfirst($contactDetails->cd_state) .' '.$contactDetails->cd_zipcode.', '.ucfirst($contactDetails->cd_country); ?>
</span></p>
<p style="line-height: 1.38; margin-top: 0pt; margin-bottom: 0pt;"><strong><span style="font-size: 11pt; font-family: Lato; color: #000000; background-color: transparent; font-variant: normal; text-decoration: none; vertical-align: baseline; ">
<?php echo $contactDetails->cd_phone?>
</span></strong></p>
<p style="line-height: 1.38; margin-top: 0pt; margin-bottom: 0pt;"><strong><span style="font-size: 11pt; font-family: Lato; color: #000000; background-color: transparent; font-variant: normal; text-decoration: none; vertical-align: baseline; ">
<?php echo $contactDetails->cd_email?>
</span></strong></p>
</div>
		<?php if($summary){ ?>
		<h1 style="line-height: 1.2; margin-top: 16pt; margin-bottom: 0pt; margin-right: -1.5pt;"><strong><span style="font-size: 13.999999999999998pt; font-family: 'Playfair Display'; color: #f75d5d; background-color: transparent; font-variant: normal; text-decoration: none; vertical-align: baseline; ">Summary</span></strong></h1>
		<p style="line-height: 1.56; margin-top: 11pt; margin-bottom: 0pt;"><span style="font-size: 11pt; font-family: Lato; color: #000000; background-color: transparent; font-weight: 400; font-variant: normal; text-decoration: none; vertical-align: baseline; ">
	<?php echo ucfirst($summary->sm_info) ?>
	
</span></p>
<?php }?> 
		<?php if($skills){ ?>
		<h1 style="line-height: 1.2; margin-top: 16pt; margin-bottom: 0pt; margin-right: -1.5pt;"><strong><span style="font-size: 13.999999999999998pt; font-family: 'Playfair Display'; color: #f75d5d; background-color: transparent; font-variant: normal; text-decoration: none; vertical-align: baseline; ">Skills</span></strong></h1>

		<?php  foreach($skills  as $skill){ ?>
		<p style="line-height: 1.56; margin-top: 11pt; margin-bottom: 0pt;">
			<span style="font-size: 11pt; font-family: Lato; color: #000000; background-color: transparent; font-weight: 400; font-variant: normal; text-decoration: none; vertical-align: baseline; "> 

				<?php echo ucfirst($skill->sk_name) ?> 

			</span>
		</p>
		<?php }
		} ?>

		<?php if($experiences){ ?>

		<h1 style="line-height: 1.2; margin-top: 16pt; margin-bottom: 0pt; margin-right: -1.5pt;"><strong><span style="font-size: 13.999999999999998pt; font-family: 'Playfair Display'; color: #f75d5d; background-color: transparent; font-variant: normal; text-decoration: none; vertical-align: baseline; ">Experience</span></strong></h1>
			
		<?php  foreach($experiences  as $experience){ ?>
		<h2 style="line-height: 1.56; margin: 11pt -1.5pt 0pt -0.75pt;"><span style="font-size: 11pt; font-family: Lato; color: #333333; background-color: transparent; font-weight: 400; font-variant: normal; text-decoration: none; vertical-align: baseline; ">

		<?php echo $experience->e_startdate.'  -  '. $experience->e_enddate; ?>
			
		</span></h2>

		<h3 style="line-height: 1.2; margin: 0pt -1.5pt 0pt -0.75pt;"><strong><span style="font-size: 12pt; font-family: 'Playfair Display'; color: #000000; background-color: transparent; font-variant: normal; text-decoration: none; vertical-align: baseline; ">
			<?php echo ucfirst($experience->e_employer); ?> 

		, <?php echo ucfirst($experience->e_city).', '. ucfirst($experience->e_state); ?>

		</span></strong><em><span style="font-size: 11pt; font-family: 'Playfair Display'; color: #000000; background-color: transparent; font-weight: 400; font-variant: normal; text-decoration: none; vertical-align: baseline; "> - 
		
		<?php echo ucfirst($experience->e_jobtitle); ?>

	</span></em></h3>
	<ul style="margin-top: 0pt; margin-bottom: 0pt;">

		<?php $ep = explode(';', $experience->e_info);
			foreach ($ep as $key => $value) {
			if ($value!=NULL or $value !=''){?>
		<li style="list-style-type: disc; padding-bottom: 3pt; font-size: 11pt; font-family: Lato; color: #000000; background-color: transparent; font-weight: 400; font-variant: normal; text-decoration: none; vertical-align: baseline; "><span style="font-size: 11pt; font-family: Lato; color: #000000; background-color: transparent; font-weight: 400; font-variant: normal; text-decoration: none; vertical-align: baseline; ">

				<?php echo ucfirst(trim($value)) ?> 

		</span>

		</li><?php }
	 	}?>
	</ul>
	<?php }
	} ?>
	<?php if($education){ ?>
		<h1 style="line-height: 1.2; margin-top: 16pt; margin-bottom: 0pt; margin-right: -1.5pt;"><strong><span style="font-size: 13.999999999999998pt; font-family: 'Playfair Display'; color: #f75d5d; background-color: transparent; font-variant: normal; text-decoration: none; vertical-align: baseline; ">Education</span></strong></h1>

		<?php  foreach($education  as $sch){ ?>				
			<h3 style="line-height: 1.2; margin: 0pt -1.5pt 0pt -0.75pt;">
				<strong>
					<span style="font-size: 11pt; font-family: 'Playfair Display'; color: #000000; background-color: transparent; font-variant: normal; text-decoration: none; vertical-align: baseline; ">

							<?php echo ucfirst($sch->ed_sch);?>, 
							<?php echo ucfirst($sch->ed_city).', '. ucfirst($sch->ed_state); ?> 
				</span>
			</strong>
			</h3>
			<h2 style="line-height: 1.56; margin: 11pt -1.5pt 0pt -0.75pt;"><span style="font-size: 11pt; font-family: Lato; color: #333333; background-color: transparent; font-weight: 400; font-variant: normal; text-decoration: none; vertical-align: baseline; ">

				<strong><?php echo ucfirst($sch->ed_deg) ?> </strong>in <?php echo ucfirst($sch->ed_field);?>
					- 
				<?php echo ucfirst($sch->ed_date_grad); ?> 
				</span>
			</h2>
		
		<p style="line-height: 1.56; margin-top: 11pt; margin-bottom: 0pt; margin-right: -1.5pt;"><span style="font-size: 11pt; font-family: Lato; color: #000000; background-color: transparent; font-weight: 400; font-variant: normal; text-decoration: none; vertical-align: baseline; ">

						<ul>
						<?php $edu = explode(';', $sch->ed_info); 

						foreach ($edu as $key => $value) {
						if ($value!=NULL){
							echo '<li>'.ucfirst($value).'</li>';
						} 
						}?>
					</ul>
				</span>
			</p>
			<?php } 
				} ?>

		<?php if($hobbies)
			{ ?>	
				<h1 style="line-height: 1.2; margin-top: 16pt; margin-bottom: 0pt; margin-right: -1.5pt;"><strong><span style="font-size: 13.999999999999998pt; font-family: 'Playfair Display'; color: #f75d5d; background-color: transparent; font-variant: normal; text-decoration: none; vertical-align: baseline; ">

					Hobbies

					</span></strong>
				</h1>
				<p style="line-height: 1.56; margin-top: 11pt; margin-bottom: 0pt;">
					<span style="font-size: 11pt; font-family: Lato; color: #000000; background-color: transparent; font-weight: 400; font-variant: normal; text-decoration: none; vertical-align: baseline; ">
						<ul>
						<?php  foreach($hobbies  as $hobby){ 
							if ($hobby!=NULL){
								echo '<li class="emp-details">'.ucfirst($hobby->hob_name).'</li>';
							 } 
							}?>
						</ul>
					</span>
				</p>
			<?php } 
				foreach($customSection  as $cust){ 
				if ($cust!=NULL){ ?>
				<h1 style="line-height: 1.2; margin-top: 16pt; margin-bottom: 0pt; margin-right: -1.5pt;"><strong><span style="font-size: 13.999999999999998pt; font-family: 'Playfair Display'; color: #f75d5d; background-color: transparent; font-variant: normal; text-decoration: none; vertical-align: baseline; ">
				<?php echo ucfirst($cust->cus_title);?> 
				</span>
				</strong></h1>
				<p style="line-height: 1.56; margin-top: 11pt; margin-bottom: 0pt;">
					<span style="font-size: 11pt; font-family: Lato; color: #000000; background-color: transparent; font-weight: 400; font-variant: normal; text-decoration: none; vertical-align: baseline; ">
					<ul>	<?php $infList = explode(";", $cust->cus_info); foreach($infList  as $info){ 
							if ($info!=NULL){
								echo '<li class="emp-details">'.ucfirst($info).'</li>';
							 } 
							}?>
					</ul></span>
			</p>
			<?php  
						}	}?>
		<?php if ($referees!=NULL){ ?>
		<section>					
			<h1 style="line-height: 1.2; margin-top: 16pt; margin-bottom: 0pt; margin-right: -1.5pt;"><strong><span style="font-size: 13.999999999999998pt; font-family: 'Playfair Display'; color: #f75d5d; background-color: transparent; font-variant: normal; text-decoration: none; vertical-align: baseline; ">
							References</span></strong></h1>
					<?php foreach($referees as $ref){ 
						if ($ref!=NULL){?>
						<h2 style="line-height: 1.2; margin-top: 11pt; margin-bottom: 0pt; margin-left:20px; padding-left: 20pt"><strong><span style="font-size: 12pt; font-family: 'Proxima Nova'; color: #353744; background-color: transparent; font-variant: normal; text-decoration: none; "><?php echo ucfirst($ref->ref_name); ?>
						</span>
					</strong></h2>
					<p style="line-height: 1.44; margin-top: 4pt; margin-bottom: 0pt; margin-left:20px; padding-left: 20pt"><span style="font-size: 11pt; font-family: 'Proxima Nova'; color: #000000; background-color: transparent; font-weight: 400; "> 	
				<?php echo ucfirst($ref->ref_title); ?> at <?php echo ucfirst($ref->ref_emp).' - '. ucfirst($ref->ref_city).', '.ucfirst($ref->ref_state).'<br>'.$ref->ref_email.'<br> '.$ref->ref_phone;?>
									 </span>
				</p> <?php } } ?>
		</section>
			<?php } ?>
<script type="text/javascript">
				function daga(gq){
					var q = gq;
					if (gq ==  1){
						
							q = 3;
					}
					
					if (gq == 2){
						q = 4;
					}
					puyModal({title:'Choose CV Template',loadPage:'chose_design/'+q});
				}		
			function dwnld(){
					// var f = __filename.split(__dirname+"/").pop();
						// alert(f);
						$.post("download/cv4",
						)

						.done(function(data){
						// console.log(data);
						// alert(data);
						var dat = JSON.parse(data)
						// alert(dat.nextUrl);
						var feedback = dat.feedback;           
						for (var i in feedback) {
						$('<div class="sent p-2 m-0 position-relative" data-is="Sophia - '+getChatTime()+'"><p class="float-left sohbet2">' + feedback[i] + ' </p></div>').appendTo($('#sohbet'));
						};
						// if(dat.preview_link !==null){
						//      var did1 = "preview_cv/"+dat.preview_link;
						//      $('#prevWindow').attr("href", did1);  
						//     }
						$('#nextUrl').val(dat.nextUrl);
						$("#sohbet").animate({ scrollTop: 100000000000000000000000000000000000000 }, "slow"); 
		  				})

			      		.fail(function(data){
			              // alert(data);
			             	$('<div class="sent p-2 m-0 position-relative" data-is="Sophia - '+getChatTime()+'"><p class="float-left sohbet2">Am having some issues connecting to my server, please ensure you have an active connection </p></div>').appendTo($('#sohbet'));
			         		$("#sohbet").animate({ scrollTop: 100000000000000000000000000000000000000 }, "slow"); 
			            });
			            $('#puyModal').modal('hide');
			            }		
			</script>
</body>
</html>